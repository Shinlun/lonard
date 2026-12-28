import { languages } from './languages'
import { getPageUrl, rootUrl } from './urls'

export function getSitemap() {
  const alternates = [
    ...languages.map(language => ({ hreflang: language as string, href: getPageUrl(language) })),
    { hreflang: 'x-default', href: rootUrl },
  ]
    .map(({ hreflang, href }) => `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`)
    .join('\n')

  const pages = languages
    .map(language => `  <url>\n    <loc>${getPageUrl(language)}</loc>\n${alternates}\n  </url>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages}
</urlset>
`
}
