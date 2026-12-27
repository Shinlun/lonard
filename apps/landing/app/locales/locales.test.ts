import { describe, expect, it } from 'vitest'
import { texts } from '.'
import { languages } from '../lib/languages'

/** Every text with its path, for example `header.signIn`. */
function listTexts(value: unknown, path: string[] = []): [string, unknown][] {
  if (typeof value === 'object' && value !== null)
    return Object.entries(value).flatMap(([key, child]) => listTexts(child, [...path, key]))
  return [[path.join('.'), value]]
}

describe('locales', () => {
  const referenceKeys = listTexts(texts.fr).map(([path]) => path).sort()

  it.each(languages)('%s has the same keys as the reference, all filled in', (language) => {
    const entries = listTexts(texts[language])

    expect(entries.map(([path]) => path).sort()).toEqual(referenceKeys)
    for (const [path, text] of entries)
      expect(text, path).toEqual(expect.stringMatching(/\S/))
  })
})
