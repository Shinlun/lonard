import type { APIRequestContext, APIResponse, Browser, BrowserContext } from 'playwright'
import type { Language } from '../../app/lib/languages.ts'
import type { Settings } from './settings.ts'
import { newMemberName, scriptTexts } from './texts.ts'

/** The first restore uploads the photos of the demo. */
const RESTORE_TIMEOUT = 10 * 60_000

/** Only the fields the script reads. */
export interface DemoMember {
  id: string
  firstName: string
  lastName: string
  nickname?: string | null
  address?: string | null
  email?: string | null
  avatar?: string
  generation?: number
  authUser?: { id: string, email: string }
  spouse?: { member: { firstName: string, lastName: string } }
}

interface DemoPost {
  id: string
  author?: { id: string } | null
  medias: unknown[]
  stats: { comments: number }
}

/** Calls the API of the demo with the session of a browser context. */
export class DemoApi {
  private readonly request: APIRequestContext
  private readonly apiUrl: string
  private readonly appUrl: string

  constructor(context: BrowserContext, apiUrl: string, appUrl: string) {
    this.request = context.request
    this.apiUrl = apiUrl
    this.appUrl = appUrl
  }

  async call<T = void>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, data?: unknown, timeout?: number): Promise<T> {
    const response: APIResponse = await this.request.fetch(`${this.apiUrl}/api${path}`, {
      method,
      data,
      timeout,
      // Better Auth refuses a request without the origin of the app
      headers: { origin: this.appUrl },
    })
    if (!response.ok()) {
      throw new Error(`${method} ${path.split('?')[0]} failed with status ${response.status()}: ${await response.text()}`)
    }
    const body = await response.text()
    return (body ? JSON.parse(body) : undefined) as T
  }

  async signIn(email: string, password: string) {
    await this.call('POST', '/auth/sign-in/email', { email, password })
  }

  /** Erases the data of the demo and loads its content in this language. Ends every session. */
  async restore(language: Language) {
    await this.call('POST', `/admin/demo/restore?language=${language === 'ko' ? 'kr' : language}`, undefined, RESTORE_TIMEOUT)
  }

  async getAccount() {
    const { user } = await this.call<{ user: { id: string, member?: { id: string } } }>('GET', '/auth/get-session')
    if (!user.member) {
      throw new Error('The account is not linked to a member')
    }
    return { userId: user.id, member: await this.call<DemoMember>('GET', `/members/${user.member.id}`) }
  }

  async getMembers() {
    const members: DemoMember[] = []
    let hasMore = true
    while (hasMore) {
      const page = await this.call<{ data: DemoMember[], meta: { hasMore: boolean } }>('GET', `/members?offset=${members.length}&pageSize=100`)
      members.push(...page.data)
      hasMore = page.meta.hasMore
    }
    return members
  }

  async getGenealogyTree(memberId: string) {
    return this.call<{ id: string, children: string[] }[]>('GET', `/members/${memberId}/genealogy-tree`)
  }

  async getAccountMembers() {
    const { data } = await this.call<{ data: DemoMember[] }>('GET', '/members/search?search=&hasAccount=true&offset=0&pageSize=100')
    return data
  }

  async getPosts() {
    const { data } = await this.call<{ data: DemoPost[] }>('GET', '/posts?offset=0&pageSize=50')
    return data
  }

  async setTheme(userId: string, theme: 'dark' | 'light') {
    await this.call('PATCH', `/users/${userId}/ui-preferences`, { theme })
  }

  /** The assistant must only have proposed the new member. */
  async assertNewMemberIsNotCreated() {
    const { firstName, lastName } = newMemberName
    const { data } = await this.call<{ data: DemoMember[] }>('GET', `/members/search?search=${encodeURIComponent(`${firstName} ${lastName}`)}&offset=0&pageSize=1`)
    if (data.length > 0) {
      throw new Error('The member requested from the assistant was created')
    }
  }
}

/**
 * The restore creates no notification. The other accounts of the demo, which all have the same
 * password, react to a post of the account, comment, mention and invite it.
 */
export async function createNotifications(browser: Browser, api: DemoApi, apiUrl: string, { appUrl, password }: Settings, language: Language) {
  const texts = scriptTexts[language]
  const { member } = await api.getAccount()
  const posts = await api.getPosts()
  const ownPost = posts.find(({ author }) => author?.id === member.id)
  const otherPost = posts.find(({ author }) => author && author.id !== member.id)
  const accounts = (await api.getAccountMembers()).flatMap(({ id, authUser }) => authUser && id !== member.id ? [authUser.email] : [])
  if (!ownPost || !otherPost || accounts.length === 0) {
    throw new Error('The demo has no post or no other account to create notifications with')
  }

  const tomorrow = new Date(Date.now() + 24 * 3600_000)
  const inTwoHours = new Date(tomorrow.getTime() + 2 * 3600_000)
  // From the oldest to the newest: the list shows the newest first
  const steps: ((other: DemoApi) => Promise<void>)[] = [
    other => other.call('POST', '/reactions', { type: 'like', postId: ownPost.id }),
    other => other.call('POST', '/events', { title: texts.eventTitle, startDate: tomorrow, endDate: inTwoHours, public: true, guestIds: [member.id] }),
    other => other.call('POST', `/posts/${otherPost.id}/comments`, { content: texts.mention(`[@${member.firstName}](/members/${member.id})`) }),
    other => other.call('POST', '/reactions', { type: 'love', postId: ownPost.id }),
    other => other.call('POST', `/posts/${ownPost.id}/comments`, { content: texts.comment }),
  ]

  for (const [index, step] of steps.entries()) {
    const context = await browser.newContext()
    const other = new DemoApi(context, apiUrl, appUrl)
    await other.signIn(accounts[index % accounts.length]!, password)
    await step(other)
    await context.close()
  }
}
