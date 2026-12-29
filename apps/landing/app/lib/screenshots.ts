import type { Language } from './languages'

export const screens = ['home', 'timeline', 'post', 'calendar', 'member', 'genealogy', 'assistant', 'notifications', 'settings'] as const

export type Screen = typeof screens[number]

export const screenshotSizes = ['desktop', 'phone'] as const

export type ScreenshotSize = typeof screenshotSizes[number]

const desktopDimensions: Partial<Record<Screen, { width: number, height: number }>> = {
  home: { width: 2480, height: 1400 },
  assistant: { width: 960, height: 1040 },
}

/** Address and dimensions of a screenshot. The files are in `public/screenshots`. */
export function getScreenshot(screen: Screen, language: Language, size: ScreenshotSize) {
  const dimensions = size === 'phone'
    ? { width: 780, height: 1200 }
    : desktopDimensions[screen] ?? { width: 1600, height: 1200 }

  return { src: `/screenshots/${screen}-${language}-${size}.webp`, ...dimensions }
}
