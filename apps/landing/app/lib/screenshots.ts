import type { Language } from './languages'
import { languages } from './languages.ts'

export const screens = ['home', 'timeline', 'post', 'calendar', 'member', 'genealogy', 'assistant', 'notifications', 'settings'] as const

export type Screen = typeof screens[number]

export const screenshotSizes = ['desktop', 'phone'] as const

export type ScreenshotSize = typeof screenshotSizes[number]

/** `page` is the image of the page, often cropped. `full` shows the whole window of the app, in the dialog. */
export type ScreenshotVersion = 'page' | 'full'

const desktopDimensions: Partial<Record<Screen, { width: number, height: number }>> = {
  home: { width: 2480, height: 1400 },
  assistant: { width: 960, height: 1040 },
}

const fullDimensions: Record<ScreenshotSize, { width: number, height: number }> = {
  desktop: { width: 2400, height: 1600 },
  phone: { width: 780, height: 1680 },
}

function getPageDimensions(screen: Screen, size: ScreenshotSize) {
  return size === 'phone'
    ? { width: 780, height: 1200 }
    : desktopDimensions[screen] ?? { width: 1600, height: 1200 }
}

/** Address and dimensions of a screenshot. The files are in `public/screenshots`. */
export function getScreenshot(screen: Screen, language: Language, size: ScreenshotSize, version: ScreenshotVersion = 'page') {
  const dimensions = version === 'full' ? fullDimensions[size] : getPageDimensions(screen, size)

  return { src: `/screenshots/${screen}-${language}-${size}${version === 'full' ? '-full' : ''}.webp`, ...dimensions }
}

/** The desktop image of `post` is not on the page: nothing opens a full version of it. */
export function getScreenshotVersions(screen: Screen, size: ScreenshotSize): ScreenshotVersion[] {
  return screen === 'post' && size === 'desktop' ? ['page'] : ['page', 'full']
}

/** Every file of `public/screenshots`. */
export const screenshots = screens.flatMap(screen =>
  languages.flatMap(language =>
    screenshotSizes.flatMap(size =>
      getScreenshotVersions(screen, size).map(version => getScreenshot(screen, language, size, version)),
    ),
  ),
)
