import type { Buffer } from 'node:buffer'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { screenshots } from './screenshots'

/** Reads the dimensions in the header of a WebP file, for its three formats. */
function getWebpDimensions(file: Buffer) {
  switch (file.toString('latin1', 8, 16)) {
    case 'WEBPVP8 ':
      return { width: file.readUInt16LE(26) & 0x3FFF, height: file.readUInt16LE(28) & 0x3FFF }
    case 'WEBPVP8L': {
      const bits = file.readUInt32LE(21)
      return { width: (bits & 0x3FFF) + 1, height: ((bits >>> 14) & 0x3FFF) + 1 }
    }
    case 'WEBPVP8X':
      return { width: file.readUIntLE(24, 3) + 1, height: file.readUIntLE(27, 3) + 1 }
    default:
      throw new Error('Not a WebP file')
  }
}

describe('screenshots', () => {
  it.each(screenshots)('$src exists, in $width × $height', ({ src, width, height }) => {
    const file = readFileSync(new URL(`../../public${src}`, import.meta.url))

    expect(getWebpDimensions(file)).toEqual({ width, height })
  })

  it('has no other file', () => {
    const files = readdirSync(new URL('../../public/screenshots', import.meta.url))

    expect(files.map(file => `/screenshots/${file}`).sort()).toEqual(screenshots.map(({ src }) => src).sort())
  })
})
