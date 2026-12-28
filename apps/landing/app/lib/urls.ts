import type { Language } from './languages'

function withoutTrailingSlash(url: string) {
  return url.replace(/\/+$/, '')
}

const landingUrl = withoutTrailingSlash(import.meta.env.VITE_LANDING_URL)

export const repositoryUrl = 'https://github.com/Shinlun/lonard'

export const installationGuideUrl = `${repositoryUrl}/blob/main/docs/self-hosting.md`

export const contactUrl = 'mailto:contact@lonard.fr'

/** Redirects to the page of the browser's language. */
export const rootUrl = `${landingUrl}/`

export function getPageUrl(language: Language) {
  return `${landingUrl}/${language}`
}

/** Absolute address of a file of `public`, from its path with the leading slash. */
export function getFileUrl(path: string) {
  return `${landingUrl}${path}`
}
