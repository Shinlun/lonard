import { describe, expect, it } from 'vitest'
import { readSettings, redact } from './settings.ts'

const env = {
  SCREENSHOTS_APP_URL: 'https://demo.example/',
  SCREENSHOTS_EMAIL: 'admin@demo.example',
  SCREENSHOTS_PASSWORD: 'a password',
}

describe('readSettings', () => {
  it('reads the three variables', () => {
    expect(readSettings(env)).toEqual({ appUrl: 'https://demo.example', email: 'admin@demo.example', password: 'a password' })
  })

  it.each(Object.keys(env))('refuses to run without %s', (name) => {
    expect(() => readSettings({ ...env, [name]: undefined })).toThrow(name)
    expect(() => readSettings({ ...env, [name]: ' ' })).toThrow(name)
  })

  it('refuses an invalid address, without printing it', () => {
    expect(() => readSettings({ ...env, SCREENSHOTS_APP_URL: 'demo.example' })).toThrow(/^(?!.*demo\.example)/)
  })
})

describe('redact', () => {
  it('hides every secret, even when one contains another', () => {
    expect(redact('fill("demo-pass") on https://demo', ['demo', 'demo-pass'])).toBe('fill("***") on https://***')
  })
})
