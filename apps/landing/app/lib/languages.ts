export const languages = ['fr', 'en', 'ko'] as const

export type Language = typeof languages[number]

export const defaultLanguage: Language = 'en'

/** The language of a page is the first part of its URL: /fr, /en or /ko. */
export function getLanguageFromPath(pathname: string): Language {
  const segment = pathname.split('/')[1]
  return languages.find(language => language === segment) ?? defaultLanguage
}
