import type { MetaDescriptor } from 'react-router'
import type { Language } from './languages'
import { texts } from '../locales'
import { languages } from './languages'
import { getScreenshot } from './screenshots'
import { getFileUrl, getPageUrl, rootUrl } from './urls'

const openGraphLocales: Record<Language, string> = {
  fr: 'fr_FR',
  en: 'en_US',
  ko: 'ko_KR',
}

export function getPageMetadata(language: Language): MetaDescriptor[] {
  const { title, description } = texts[language].meta
  const image = getScreenshot('home', language, 'desktop')

  return [
    { title },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: getPageUrl(language) },
    ...languages.map(alternate => ({
      tagName: 'link' as const,
      rel: 'alternate',
      hrefLang: alternate,
      href: getPageUrl(alternate),
    })),
    { tagName: 'link', rel: 'alternate', hrefLang: 'x-default', href: rootUrl },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'Lonard' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: getPageUrl(language) },
    { property: 'og:locale', content: openGraphLocales[language] },
    ...languages
      .filter(alternate => alternate !== language)
      .map(alternate => ({ property: 'og:locale:alternate', content: openGraphLocales[alternate] })),
    { property: 'og:image', content: getFileUrl(image.src) },
    { property: 'og:image:type', content: 'image/webp' },
    { property: 'og:image:width', content: String(image.width) },
    { property: 'og:image:height', content: String(image.height) },
    { property: 'og:image:alt', content: texts[language].hero.image },
    { name: 'twitter:card', content: 'summary_large_image' },
  ]
}
