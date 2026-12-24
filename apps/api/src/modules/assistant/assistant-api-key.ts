import { Buffer } from 'node:buffer'
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { config } from '../../config/env.config'

/** Which Anthropic key a model call uses. Only the common key counts in the limits. */
export enum AssistantKeySource {
  PERSONAL = 'personal',
  COMMON = 'common',
}

/** The key of one answer. A personal key is never replaced by the common one. */
export type AssistantCredential
  = | { source: AssistantKeySource.COMMON, apiKey: string | undefined }
    | { source: AssistantKeySource.PERSONAL, apiKey: string, lastFour: string }

/**
 * The only place that reads the common Anthropic API key. Every Claude client gets its key from
 * an `AssistantCredential`. Never log the returned value.
 */
export function getAssistantApiKey(): string | undefined {
  return config.assistant.anthropicApiKey
}

/** The secret that encrypts the personal keys. Without it, personal keys are unavailable. */
export function getKeyEncryptionSecret(): string | undefined {
  return config.assistant.keyEncryptionSecret
}

/** Console API keys only: subscription tokens (`sk-ant-oat...`) and other keys are refused. */
const CONSOLE_API_KEY_PATTERN = /^sk-ant-api\w*-[\w-]+$/
const SUBSCRIPTION_TOKEN_PREFIX = 'sk-ant-oat'

export type ApiKeyFormat = 'console' | 'subscription_token' | 'invalid'

export function getApiKeyFormat(apiKey: string): ApiKeyFormat {
  if (apiKey.startsWith(SUBSCRIPTION_TOKEN_PREFIX))
    return 'subscription_token'
  return CONSOLE_API_KEY_PATTERN.test(apiKey) ? 'console' : 'invalid'
}

const ENCRYPTION_VERSION = 'v1'
const IV_BYTES = 12

function deriveKey(secret: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), 'lonard-assistant-api-key', 32))
}

/**
 * AES-256-GCM, with the account id as additional data: a row copied to another account cannot
 * be decrypted. Returns `v1.<iv>.<tag>.<ciphertext>`, base64.
 */
export function encryptApiKey(apiKey: string, secret: string, userId: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(secret), iv)
  cipher.setAAD(Buffer.from(userId))
  const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()])
  return [ENCRYPTION_VERSION, iv, cipher.getAuthTag(), ciphertext].map(part => typeof part === 'string' ? part : part.toString('base64')).join('.')
}

/** Throws when the secret, the account or the stored value does not match. */
export function decryptApiKey(encrypted: string, secret: string, userId: string): string {
  const [version, iv, tag, ciphertext] = encrypted.split('.')
  if (version !== ENCRYPTION_VERSION || !iv || !tag || !ciphertext) {
    throw new Error('Unknown encrypted key format')
  }
  const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), Buffer.from(iv, 'base64'))
  decipher.setAAD(Buffer.from(userId))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8')
}

/** Whether accounts can add a personal key: the assistant is on, not in demo, and the secret is set. */
export function arePersonalKeysAvailable(): boolean {
  return config.assistant.enabled && config.env !== 'demo' && !!getKeyEncryptionSecret()
}
