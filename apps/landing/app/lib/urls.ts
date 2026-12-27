import type { Language } from './languages'

function withoutTrailingSlash(url: string) {
  return url.replace(/\/+$/, '')
}

const landingUrl = withoutTrailingSlash(import.meta.env.VITE_LANDING_URL)
const appUrl = withoutTrailingSlash(import.meta.env.VITE_APP_URL)

export const loginUrl = `${appUrl}/login`

export const repositoryUrl = 'https://github.com/Shinlun/lonard'

/** Redirects to the page of the browser's language. */
export const rootUrl = `${landingUrl}/`

export function getPageUrl(language: Language) {
  return `${landingUrl}/${language}`
}
