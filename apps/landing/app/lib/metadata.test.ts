import { describe, expect, it } from 'vitest'
import { texts } from '../locales'
import { languages } from './languages'
import { getPageMetadata } from './metadata'
import { getSitemap } from './sitemap'
import { loginUrl } from './urls'

const alternates = [
  ['fr', 'https://landing.example/fr'],
  ['en', 'https://landing.example/en'],
  ['ko', 'https://landing.example/ko'],
  ['x-default', 'https://landing.example/'],
]

describe.each(languages)('metadata of /%s', (language) => {
  const metadata = getPageMetadata(language)
  const { title, description } = texts[language].meta

  it('has its own title and description', () => {
    expect(metadata).toContainEqual({ title })
    expect(metadata).toContainEqual({ name: 'description', content: description })
  })

  it('links to itself and to the other languages', () => {
    expect(metadata).toContainEqual({ tagName: 'link', rel: 'canonical', href: `https://landing.example/${language}` })
    for (const [hrefLang, href] of alternates)
      expect(metadata).toContainEqual({ tagName: 'link', rel: 'alternate', hrefLang, href })
  })

  it('has Open Graph tags', () => {
    expect(metadata).toContainEqual({ property: 'og:title', content: title })
    expect(metadata).toContainEqual({ property: 'og:description', content: description })
    expect(metadata).toContainEqual({ property: 'og:url', content: `https://landing.example/${language}` })
    expect(metadata.filter(tag => 'property' in tag && tag.property === 'og:locale:alternate')).toHaveLength(2)
  })

  it('has a preview image in its language', () => {
    expect(metadata).toContainEqual({ property: 'og:image', content: `https://landing.example/screenshots/home-${language}-desktop.webp` })
    expect(metadata).toContainEqual({ property: 'og:image:type', content: 'image/webp' })
    expect(metadata).toContainEqual({ property: 'og:image:width', content: '2480' })
    expect(metadata).toContainEqual({ property: 'og:image:height', content: '1400' })
    expect(metadata).toContainEqual({ property: 'og:image:alt', content: texts[language].hero.image })
    expect(metadata).toContainEqual({ name: 'twitter:card', content: 'summary_large_image' })
  })
})

describe('sitemap', () => {
  it('lists each page with its alternates', () => {
    const sitemap = getSitemap()

    for (const language of languages)
      expect(sitemap).toContain(`<loc>https://landing.example/${language}</loc>`)
    for (const [hreflang, href] of alternates)
      expect(sitemap.split(`hreflang="${hreflang}" href="${href}"`)).toHaveLength(languages.length + 1)
  })
})

describe('login link', () => {
  it('opens the login page of the app, without a double slash', () => {
    expect(loginUrl).toBe('https://app.example/login')
  })
})
