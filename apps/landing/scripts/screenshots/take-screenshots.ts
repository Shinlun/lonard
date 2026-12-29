import type { Buffer } from 'node:buffer'
/**
 * Takes the screenshots of the landing page in a demo of Lonard, and replaces the files of
 * `public/screenshots`. It ERASES the data of the demo. Run by hand, never in CI: see the README.
 */
import type { Browser, BrowserContext, Page, Request } from 'playwright'
import type { Language } from '../../app/lib/languages.ts'
import type { Screen, ScreenshotSize, ScreenshotVersion } from '../../app/lib/screenshots.ts'
import type { DemoMember } from './demo-api.ts'
import type { Settings } from './settings.ts'
import { writeFile } from 'node:fs/promises'
import process from 'node:process'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { languages } from '../../app/lib/languages.ts'
import { getScreenshot, getScreenshotVersions, screenshots, screenshotSizes } from '../../app/lib/screenshots.ts'
import { createNotifications, DemoApi } from './demo-api.ts'
import { readSettings, redact } from './settings.ts'
import { scriptTexts } from './texts.ts'

const locales: Record<Language, string> = { fr: 'fr-FR', en: 'en-GB', ko: 'ko-KR' }
const REQUESTS_TIMEOUT = 30_000
/** Without any request for this long, the page is loaded. */
const QUIET_TIME = 500
const ASSISTANT_TIMEOUT = 3 * 60_000
const ASSISTANT_ATTEMPTS = 3
/** Width of the menu and height of the header of the app, on a computer. */
const MENU_WIDTH = 256
const HEADER_HEIGHT = 56

interface Frame {
  /** Size of the browser window, in CSS pixels */
  viewport: { width: number, height: number }
  /** Top left corner of the image, which goes to the right and bottom edges of the window */
  origin: { x: number, y: number }
  scale: number
}

/**
 * Pixels of the file for one CSS pixel. The smaller it is, the more of the page is in the image, and
 * the smaller its text: each value is the largest that shows what the description of the image says.
 */
const scales: Record<Screen, Record<ScreenshotSize, number>> = {
  // Wide enough for the three columns
  home: { desktop: 40 / 21, phone: 2 },
  timeline: { desktop: 1.25, phone: 1.25 },
  post: { desktop: 1.25, phone: 1.25 },
  calendar: { desktop: 1.25, phone: 1.5 },
  member: { desktop: 1.25, phone: 1.25 },
  genealogy: { desktop: 1.25, phone: 1.25 },
  assistant: { desktop: 1.25, phone: 1.5 },
  notifications: { desktop: 2, phone: 2 },
  settings: { desktop: 2, phone: 1.5 },
}

/**
 * Same for the full versions. On a computer, the window shows at least what is in the image of the page.
 * On a phone, the text is larger than there when possible, and the window is taller.
 */
function getFullScale(screen: Screen, size: ScreenshotSize) {
  if (size === 'desktop') {
    return 25 / 16
  }
  // The app limits how far the tree zooms out: it does not fit in a narrower window
  return screen === 'genealogy' ? scales.genealogy.phone : Math.max(scales[screen].phone, 1.5)
}

function getFrame(screen: Screen, language: Language, size: ScreenshotSize, version: ScreenshotVersion): Frame {
  const file = getScreenshot(screen, language, size, version)
  const scale = version === 'full' ? getFullScale(screen, size) : scales[screen][size]
  const image = { width: Math.round(file.width / scale), height: Math.round(file.height / scale) }
  // The assistant covers the window when it is narrow
  if (version === 'full' || size === 'phone' || screen === 'home' || screen === 'assistant') {
    return { viewport: image, origin: { x: 0, y: 0 }, scale }
  }
  // Without the menu, and without the header unless something opens from it
  const y = screen === 'notifications' || screen === 'settings' ? 0 : HEADER_HEIGHT
  return {
    viewport: { width: MENU_WIDTH + image.width, height: y + image.height },
    origin: { x: MENU_WIDTH, y },
    scale,
  }
}

/**
 * Follows the requests of a page, to wait until they are all done. Playwright's `networkidle` cannot
 * be used: the notifications socket can fall back to requests that stay open.
 */
function trackRequests(page: Page) {
  const pending = new Set<Request>()
  let lastChange = Date.now()
  page.on('request', (request) => {
    if (!request.url().includes('/socket.io/')) {
      pending.add(request)
      lastChange = Date.now()
    }
  })
  const handleEnd = (request: Request) => {
    if (pending.delete(request)) {
      lastChange = Date.now()
    }
  }
  page.on('requestfinished', handleEnd)
  page.on('requestfailed', handleEnd)

  return async () => {
    const deadline = Date.now() + REQUESTS_TIMEOUT
    while (pending.size > 0 || Date.now() - lastChange < QUIET_TIME) {
      if (Date.now() > deadline) {
        throw new Error(`Requests still running after ${REQUESTS_TIMEOUT / 1000} s: ${[...pending].map(request => request.url()).join(', ')}`)
      }
      await page.waitForTimeout(50)
    }
  }
}

/** Waits for the data, the images and the fonts. */
async function waitUntilReady(page: Page, waitForRequests: () => Promise<void>) {
  await waitForRequests()
  await page.waitForFunction(() => {
    const isLoading = document.querySelector('main .animate-spin, main [data-slot=skeleton]')
    const { innerWidth, innerHeight } = window
    const isVisible = (image: HTMLImageElement) => {
      const { top, bottom, left, right } = image.getBoundingClientRect()
      return bottom > 0 && right > 0 && top < innerHeight && left < innerWidth
    }
    return !isLoading && [...document.images].every(image => image.complete || !isVisible(image))
  })
  await page.evaluate(() => document.fonts.ready)
  // Some numbers count up to their value
  let text: string | null = null
  for (let next = await page.textContent('main'); next !== text; next = await page.textContent('main')) {
    text = next
    await page.waitForTimeout(QUIET_TIME)
  }
}

class Photographer {
  readonly images = new Map<string, Buffer>()
  private readonly context: BrowserContext
  private readonly appUrl: string
  private readonly language: Language

  constructor(context: BrowserContext, appUrl: string, language: Language) {
    this.context = context
    this.appUrl = appUrl
    this.language = language
  }

  /** Opens a page of the app in both sizes, for each version, prepares it and keeps its image. */
  async take(screen: Screen, path: string, prepare?: (page: Page, size: ScreenshotSize) => Promise<void>) {
    const shots = screenshotSizes.flatMap(size => getScreenshotVersions(screen, size).map(version => ({ size, version })))
    for (const { size, version } of shots) {
      const { src, width, height } = getScreenshot(screen, this.language, size, version)
      const { viewport, origin, scale } = getFrame(screen, this.language, size, version)
      const context = await this.context.browser()!.newContext({
        ...contextOptions(this.language),
        storageState: await this.context.storageState(),
        viewport,
        deviceScaleFactor: scale,
        isMobile: size === 'phone',
        hasTouch: size === 'phone',
      })
      await blockConfirmations(context)
      const page = await context.newPage()
      const waitForRequests = trackRequests(page)
      await page.goto(`${this.appUrl}${path}`)
      await page.locator('[data-tour=user-menu]').waitFor()
      await waitUntilReady(page, waitForRequests)
      if (prepare) {
        await prepare(page, size)
        await waitUntilReady(page, waitForRequests)
      }

      const png = await page.screenshot({
        animations: 'disabled',
        caret: 'hide',
        clip: { ...origin, width: viewport.width - origin.x, height: viewport.height - origin.y },
      })
      const metadata = await sharp(png).metadata()
      if (metadata.width !== width || metadata.height !== height) {
        throw new Error(`${src} is ${metadata.width} × ${metadata.height} instead of ${width} × ${height}`)
      }
      this.images.set(src, await sharp(png).webp({ quality: 85 }).toBuffer())
      await context.close()
      console.log(`  ${src}`)
    }
  }
}

function contextOptions(language: Language) {
  return { locale: locales[language], timezoneId: 'Europe/Paris', reducedMotion: 'reduce' } as const
}

/** Whatever happens on the page, the action proposed by the assistant cannot be confirmed. */
async function blockConfirmations(context: BrowserContext) {
  await context.route(/\/api\/assistant\/actions\/[^/]+\/confirm/, route => route.abort())
}

/** Signs in with the form, once: its request gives the address of the API, which can differ from the app's. */
async function findApiUrl(browser: Browser, { appUrl, email, password }: Settings): Promise<string> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`${appUrl}/login`)
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url().includes('/api/auth/sign-in/email') && response.request().method() === 'POST'),
    page.locator('form button[type=submit]').click(),
  ])
  if (!response.ok()) {
    throw new Error(`The sign-in failed with status ${response.status()}. Nothing was restored.`)
  }
  await context.close()
  return new URL(response.url()).origin
}

/** A member whose profile is well filled in. */
function findMemberToShow(members: DemoMember[]): DemoMember {
  const getScore = ({ avatar, address, email, nickname }: DemoMember) =>
    [avatar, avatar, address, email, nickname].filter(Boolean).length
  return members.reduce((best, member) => getScore(member) > getScore(best) ? member : best)
}

/** The member with the smallest tree of three generations, to show it whole. */
async function findTreeRoot(api: DemoApi, members: DemoMember[]): Promise<DemoMember> {
  let best: { member: DemoMember, size: number } | undefined
  for (const member of members.filter(({ generation }) => generation !== undefined && generation <= 2)) {
    const tree = await api.getGenealogyTree(member.id)
    const childrenById = new Map(tree.map(({ id, children }) => [id, children]))
    const countGenerations = (ids: string[]): number => {
      const known = ids.filter(id => childrenById.has(id))
      return known.length === 0 ? 0 : 1 + countGenerations(known.flatMap(id => childrenById.get(id)!))
    }
    if (countGenerations([member.id]) >= 3 && (!best || tree.length < best.size)) {
      best = { member, size: tree.length }
    }
  }
  if (!best) {
    throw new Error('The demo has no family tree of three generations')
  }
  return best.member
}

/** Zooms out until the whole tree fits in its frame, then drags it to the middle. */
async function fitTree(page: Page) {
  const frame = page.locator('[data-tour=genealogy-tree]')
  const measure = () => frame.evaluate((element, buttonsHeight) => {
    const area = element.getBoundingClientRect()
    const boxes = [...element.querySelectorAll('.react-transform-component a, .react-transform-component p')].map(node => node.getBoundingClientRect())
    const left = Math.min(...boxes.map(box => box.left))
    const right = Math.max(...boxes.map(box => box.right))
    const top = Math.min(...boxes.map(box => box.top))
    const bottom = Math.max(...boxes.map(box => box.bottom))
    return {
      isFitting: right - left <= area.width - 32 && bottom - top <= area.height - buttonsHeight - 32,
      moveX: (area.left + area.right - left - right) / 2,
      moveY: (area.top + buttonsHeight + area.bottom - top - bottom) / 2,
      // An empty corner, to drag the tree without opening a member
      corner: { x: area.left + 8, y: area.bottom - 8 },
    }
  }, 56)

  let tree = await measure()
  await page.mouse.move(tree.corner.x, tree.corner.y)
  // The wheel, because each click on the buttons zooms too far
  for (let turn = 0; turn < 50 && !tree.isFitting; turn++) {
    await page.mouse.wheel(0, 20)
    await page.waitForTimeout(50)
    tree = await measure()
  }
  if (!tree.isFitting) {
    throw new Error('The family tree does not fit in its frame')
  }
  await page.mouse.down()
  await page.mouse.move(tree.corner.x + tree.moveX, tree.corner.y + tree.moveY, { steps: 5 })
  await page.mouse.up()
}

/** Scrolls the page to put an element at this share of the height of the window. */
async function scrollTo(page: Page, selector: string, position: number) {
  await page.locator(selector).evaluate((element, position) => {
    let container = element.parentElement
    while (container && getComputedStyle(container).overflowY !== 'auto') {
      container = container.parentElement
    }
    container?.scrollBy(0, element.getBoundingClientRect().top - window.innerHeight * position)
  }, position)
}

/** Asks the question, then the new member, until the assistant proposes it. */
async function talkToAssistant(context: BrowserContext, api: DemoApi, appUrl: string, language: Language) {
  const texts = scriptTexts[language]
  const { member } = await api.getAccount()
  const parents = [member, ...(member.spouse ? [member.spouse.member] : [])]
    .map(({ firstName, lastName }) => `${firstName} ${lastName}`)
    .join(', ')

  const page = await context.newPage()
  const send = async (text: string) => {
    const input = page.locator('[role=dialog] textarea')
    await input.fill(text)
    await input.press('Enter')
    await page.locator('[role=log][aria-busy=true]').waitFor()
    await page.locator('[role=log][aria-busy=false]').waitFor({ timeout: ASSISTANT_TIMEOUT })
    if (await page.locator('[role=dialog] [role=alert]').count() > 0) {
      throw new Error('The assistant answered with an error')
    }
  }

  for (let attempt = 1; attempt <= ASSISTANT_ATTEMPTS; attempt++) {
    await api.call('DELETE', '/assistant/conversation')
    await page.goto(appUrl)
    await page.locator('[data-tour=assistant]').click()
    await send(texts.question)
    await send(texts.newMember(parents))
    if (await page.locator('[role=log] article').count() > 0) {
      await page.close()
      return
    }
    console.log(`  The assistant proposed no member (attempt ${attempt} of ${ASSISTANT_ATTEMPTS})`)
  }
  throw new Error('The assistant never proposed the new member')
}

async function takeLanguage(browser: Browser, apiUrl: string, settings: Settings, language: Language) {
  const { appUrl, email, password } = settings
  const context = await browser.newContext(contextOptions(language))
  await blockConfirmations(context)
  const api = new DemoApi(context, apiUrl, appUrl)

  console.log(`${language}: restoring the demo`)
  await api.signIn(email, password)
  await api.restore(language)
  // The restore deleted the session with the rest
  await api.signIn(email, password)

  const { status } = await api.call<{ status: string }>('GET', '/assistant/status')
  if (status !== 'available') {
    throw new Error(`The assistant of the demo is not available (${status})`)
  }

  const { userId } = await api.getAccount()
  const members = await api.getMembers()
  const photographer = new Photographer(context, appUrl, language)

  await photographer.take('home', '/')

  await photographer.take('timeline', '/posts', async (page, size) => {
    if (size === 'phone') {
      // The photos of the first post fill the screen: start at the second one, by its "view" button
      await scrollTo(page, 'main .lucide-eye >> nth=1', 0.13)
    }
  })

  const posts = await api.getPosts()
  const post = posts
    .filter(({ medias }) => medias.length > 1)
    .reduce((best, candidate) => candidate.stats.comments > best.stats.comments ? candidate : best)
  await photographer.take('post', `/posts/${post.id}`, async (page, size) => {
    if (size === 'phone') {
      // The photos are one above the other: skip the text, to show the reactions and a comment
      await scrollTo(page, '#comments', 0.62)
    }
  })
  await photographer.take('calendar', '/calendar?view=month')
  await photographer.take('member', `/members/${findMemberToShow(members).id}`)
  await photographer.take('genealogy', `/genealogy?rootId=${(await findTreeRoot(api, members)).id}`, fitTree)
  await photographer.take('settings', '/settings', async (page, size) => {
    // The emails and the colors, with the language in the menu, which covers the top on a phone
    await scrollTo(page, 'div:has(> div > #email-preference-recaps)', size === 'phone' ? 0.5 : 0.15)
    await page.locator('[data-tour=user-menu]').click()
    await page.locator('[role=menu]').waitFor()
  })

  // After the other screens, which must not show these comments
  await createNotifications(browser, api, apiUrl, settings, language)
  await photographer.take('notifications', '/', async (page) => {
    await page.locator('[data-tour=notifications] button').click()
    await page.locator('[role=menu]').waitFor()
  })

  await api.setTheme(userId, 'light')
  await talkToAssistant(context, api, appUrl, language)
  await photographer.take('assistant', '/', async (page) => {
    await page.locator('[data-tour=assistant]').click()
    await page.locator('[role=log] article').waitFor()
  })
  await api.assertNewMemberIsNotCreated()

  await context.close()
  return photographer.images
}

async function takeScreenshots(settings: Settings, addSecret: (secret: string) => void) {
  const browser = await chromium.launch()
  try {
    const apiUrl = await findApiUrl(browser, settings)
    addSecret(new URL(apiUrl).host)

    const images = new Map<string, Buffer>()
    for (const language of languages) {
      for (const [src, image] of await takeLanguage(browser, apiUrl, settings, language)) {
        images.set(src, image)
      }
    }

    // Written together at the end: a failure never leaves a mix of old and new images
    if (images.size !== screenshots.length) {
      throw new Error(`${images.size} images instead of ${screenshots.length}`)
    }
    for (const [src, image] of images) {
      await writeFile(new URL(`../../public${src}`, import.meta.url), image)
    }
    console.log(`${images.size} images written in public/screenshots`)

    // Removes the comments and the conversation of the screenshots
    console.log('Restoring the demo in French')
    const context = await browser.newContext()
    const api = new DemoApi(context, apiUrl, settings.appUrl)
    await api.signIn(settings.email, settings.password)
    await api.restore('fr')
  }
  finally {
    await browser.close()
  }
}

const secrets: string[] = []
try {
  const settings = readSettings(process.env)
  secrets.push(settings.password, settings.email, new URL(settings.appUrl).host)
  await takeScreenshots(settings, secret => secrets.push(secret))
}
catch (error) {
  console.error(redact(error instanceof Error ? error.message : String(error), secrets))
  process.exitCode = 1
}
