import { Buffer } from 'node:buffer'
import { MetadataStorage } from '@mikro-orm/core'
import { decryptApiKey, encryptApiKey, getApiKeyFormat } from '../assistant-api-key'
import { AssistantApiKey } from '../assistant-api-key.entity'

const SECRET = 'a-test-secret-of-at-least-32-characters'
const KEY = 'sk-ant-api03-AbCdEf_gh-1234'

describe('assistant personal key', () => {
  it.each([
    [KEY, 'console'],
    ['sk-ant-oat01-subscription-token', 'subscription_token'],
    ['sk-ant-admin01-admin-key', 'invalid'],
    ['sk-proj-openai-key', 'invalid'],
    ['sk-ant-api03-with space', 'invalid'],
    ['', 'invalid'],
  ])('reads the format of %p as %s', (apiKey, format) => {
    expect(getApiKeyFormat(apiKey)).toBe(format)
  })

  it('encrypts with AES-256-GCM: the stored value does not contain the key and decrypts back', () => {
    const encrypted = encryptApiKey(KEY, SECRET, 'user-1')
    expect(encrypted).toMatch(/^v1\./)
    expect(encrypted).not.toContain(KEY)
    expect(encrypted).not.toContain('1234')
    expect(decryptApiKey(encrypted, SECRET, 'user-1')).toBe(KEY)
  })

  it('uses a new IV each time', () => {
    expect(encryptApiKey(KEY, SECRET, 'user-1')).not.toBe(encryptApiKey(KEY, SECRET, 'user-1'))
  })

  it('cannot be decrypted with another secret, for another account or once altered', () => {
    const encrypted = encryptApiKey(KEY, SECRET, 'user-1')
    expect(() => decryptApiKey(encrypted, 'another-secret-of-at-least-32-characters', 'user-1')).toThrow()
    expect(() => decryptApiKey(encrypted, SECRET, 'user-2')).toThrow()
    const [version, iv, tag, ciphertext] = encrypted.split('.')
    const altered = Buffer.from(ciphertext, 'base64')
    altered[0] ^= 1
    expect(() => decryptApiKey([version, iv, tag, altered.toString('base64')].join('.'), SECRET, 'user-1')).toThrow()
    expect(() => decryptApiKey('plain-text', SECRET, 'user-1')).toThrow()
  })

  it('is deleted with the account and never serialized', () => {
    const { properties } = MetadataStorage.getMetadataFromDecorator(AssistantApiKey) as unknown as { properties: Record<string, object> }
    expect(properties.user).toMatchObject({ deleteRule: 'cascade', fieldName: 'userId' })
    expect(properties.encryptedKey).toMatchObject({ hidden: true })
  })
})
