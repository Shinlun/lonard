import { describe, expect, it } from 'vitest'
import { getLanguageFromPath } from './languages'

describe('getLanguageFromPath', () => {
  it.each([
    ['/fr', 'fr'],
    ['/en', 'en'],
    ['/ko', 'ko'],
    ['/ko/', 'ko'],
  ])('reads the language of %s', (pathname, language) => {
    expect(getLanguageFromPath(pathname)).toBe(language)
  })

  it.each(['/', '/kr', '/french'])('uses English for %s', (pathname) => {
    expect(getLanguageFromPath(pathname)).toBe('en')
  })
})
