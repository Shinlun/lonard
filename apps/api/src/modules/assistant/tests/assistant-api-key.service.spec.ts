import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Logger } from '@nestjs/common'
import { config } from '../../../config/env.config'
import { AssistantAccountLock } from '../assistant-account-lock'
import { AssistantKeySource, encryptApiKey } from '../assistant-api-key'
import { AssistantApiKey } from '../assistant-api-key.entity'
import { AssistantApiKeyService } from '../assistant-api-key.service'
import { AssistantConversation } from '../assistant-conversation.entity'

const SECRET = 'a-test-secret-of-at-least-32-characters'
const KEY = 'sk-ant-api03-alice-personal-key-wxyz'

interface KeyRow { user: string, encryptedKey: string, lastFour: string }

describe('assistantApiKeyService', () => {
  /** The key table, and the accounts that have a conversation */
  let rows: KeyRow[]
  let conversations: Set<string>
  const em = {
    findOne: jest.fn(async (_entity: unknown, where: { user: string }) => rows.find(row => row.user === where.user) ?? null),
    nativeDelete: jest.fn(async (entity: unknown, where: { user: string }) => {
      if (entity === AssistantConversation) {
        return conversations.delete(where.user) ? 1 : 0
      }
      const before = rows.length
      rows = rows.filter(row => row.user !== where.user)
      return before - rows.length
    }),
    insert: jest.fn(async (_entity: unknown, data: KeyRow) => {
      rows.push(data)
    }),
    transactional: jest.fn(async (run: (em: unknown) => Promise<unknown>): Promise<unknown> => run(em)),
  }
  const claude = { isApiKeyAccepted: jest.fn() }
  let lock: AssistantAccountLock
  let service: AssistantApiKeyService

  function mockConfig(assistant: Partial<typeof config.assistant> = {}, env: typeof config.env = 'production') {
    jest.replaceProperty(config, 'assistant', {
      enabled: true,
      anthropicApiKey: 'common-key',
      monthlyBudgetUsd: 100,
      userMonthlyBudgetUsd: 20,
      budgetResetDay: 1,
      keyEncryptionSecret: SECRET,
      ...assistant,
    })
    jest.replaceProperty(config, 'env', env)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.restoreAllMocks()
    mockConfig()
    rows = []
    conversations = new Set(['alice', 'bob'])
    claude.isApiKeyAccepted.mockResolvedValue(true)
    lock = new AssistantAccountLock()
    service = new AssistantApiKeyService(em as never, claude as never, lock)
  })

  describe('setKey', () => {
    it('checks the key, stores it encrypted for the account only, and deletes its conversation', async () => {
      await service.setKey('alice', KEY)
      expect(claude.isApiKeyAccepted).toHaveBeenCalledWith(KEY)
      expect(em.insert).toHaveBeenCalledWith(AssistantApiKey, expect.objectContaining({ user: 'alice', lastFour: 'wxyz' }))
      expect(rows).toHaveLength(1)
      expect(rows[0].encryptedKey).not.toContain('alice-personal')
      expect(conversations).toEqual(new Set(['bob']))

      expect(await service.getCredential('alice')).toEqual({ source: AssistantKeySource.PERSONAL, apiKey: KEY, lastFour: 'wxyz' })
      expect(await service.getCredential('bob')).toEqual({ source: AssistantKeySource.COMMON, apiKey: 'common-key' })
    })

    it('replaces the key and starts a new conversation', async () => {
      await service.setKey('alice', KEY)
      conversations.add('alice')
      await service.setKey('alice', 'sk-ant-api03-new-key-5678')
      expect(rows).toHaveLength(1)
      expect(await service.getCredential('alice')).toMatchObject({ apiKey: 'sk-ant-api03-new-key-5678', lastFour: '5678' })
      expect(conversations.has('alice')).toBe(false)
    })

    it.each([
      ['sk-ant-oat01-subscription', 'ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN'],
      ['not-a-key', 'ASSISTANT_API_KEY_INVALID_FORMAT'],
      ['sk-ant-admin01-admin', 'ASSISTANT_API_KEY_INVALID_FORMAT'],
    ])('refuses %p without calling Anthropic', async (apiKey, code) => {
      await expect(service.setKey('alice', apiKey)).rejects.toEqual(new BadRequestException(code))
      expect(claude.isApiKeyAccepted).not.toHaveBeenCalled()
      expect(rows).toEqual([])
      expect(conversations.has('alice')).toBe(true)
    })

    it('refuses a key Anthropic does not accept, and keeps the current one and the conversation', async () => {
      await service.setKey('alice', KEY)
      conversations.add('alice')
      claude.isApiKeyAccepted.mockResolvedValue(false)
      await expect(service.setKey('alice', 'sk-ant-api03-revoked-0000')).rejects.toEqual(new BadRequestException('ASSISTANT_API_KEY_INVALID'))
      expect(await service.getCredential('alice')).toMatchObject({ apiKey: KEY })
      expect(conversations.has('alice')).toBe(true)
    })

    it('answers 502 when Anthropic cannot be reached, without logging the key', async () => {
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation()
      claude.isApiKeyAccepted.mockRejectedValue(new Error(`timeout ${KEY}`))
      await expect(service.setKey('alice', KEY)).rejects.toEqual(new BadGatewayException('ASSISTANT_API_KEY_CHECK_FAILED'))
      expect(JSON.stringify(error.mock.calls)).not.toContain('sk-ant')
      expect(rows).toEqual([])
    })

    it('refuses without the encryption secret, and when the assistant is off or in demo', async () => {
      mockConfig({ keyEncryptionSecret: undefined })
      await expect(service.setKey('alice', KEY)).rejects.toEqual(new ForbiddenException('ASSISTANT_PERSONAL_KEY_UNAVAILABLE'))
      mockConfig({ enabled: false })
      await expect(service.setKey('alice', KEY)).rejects.toEqual(new ForbiddenException('ASSISTANT_UNAVAILABLE'))
      mockConfig({}, 'demo')
      await expect(service.setKey('alice', KEY)).rejects.toEqual(new ForbiddenException('ASSISTANT_UNAVAILABLE'))
      expect(claude.isApiKeyAccepted).not.toHaveBeenCalled()
    })

    it('ignores a stored key in demo: the common key applies', async () => {
      await service.setKey('alice', KEY)
      mockConfig({}, 'demo')
      expect(await service.getCredential('alice')).toEqual({ source: AssistantKeySource.COMMON, apiKey: 'common-key' })
    })

    it('waits for no answer: refused while one is running for the account', async () => {
      let release!: () => void
      const running = lock.run('alice', () => new Promise<void>((resolve) => {
        release = resolve
      }))
      await expect(service.setKey('alice', KEY)).rejects.toEqual(new ConflictException('ASSISTANT_BUSY'))
      await expect(service.deleteKey('alice')).rejects.toEqual(new ConflictException('ASSISTANT_BUSY'))
      // Another account is not blocked
      await service.setKey('bob', KEY)
      release()
      await running
    })
  })

  describe('deleteKey', () => {
    it('deletes the key and the conversation: the common key applies again', async () => {
      await service.setKey('alice', KEY)
      conversations.add('alice')
      await service.deleteKey('alice')
      expect(rows).toEqual([])
      expect(conversations.has('alice')).toBe(false)
      expect(await service.getCredential('alice')).toEqual({ source: AssistantKeySource.COMMON, apiKey: 'common-key' })
    })

    it('keeps the conversation when there was no key', async () => {
      await service.deleteKey('alice')
      expect(conversations.has('alice')).toBe(true)
    })

    it('only deletes the session account\'s key', async () => {
      await service.setKey('alice', KEY)
      await service.setKey('bob', 'sk-ant-api03-bob-key-1234')
      await service.deleteKey('alice')
      expect(await service.getCredential('bob')).toMatchObject({ source: AssistantKeySource.PERSONAL, apiKey: 'sk-ant-api03-bob-key-1234' })
    })
  })

  describe('getCredential', () => {
    it('never decrypts another account\'s key, even if its row is moved', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation()
      rows = [{ user: 'bob', encryptedKey: encryptApiKey(KEY, SECRET, 'alice'), lastFour: 'wxyz' }]
      expect(await service.getCredential('bob')).toEqual({ source: AssistantKeySource.COMMON, apiKey: 'common-key' })
      expect(JSON.stringify(warn.mock.calls)).not.toContain('sk-ant')
    })

    it('ignores stored keys without the secret, or after it changed', async () => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation()
      rows = [{ user: 'alice', encryptedKey: encryptApiKey(KEY, SECRET, 'alice'), lastFour: 'wxyz' }]
      mockConfig({ keyEncryptionSecret: undefined })
      expect((await service.getCredential('alice')).source).toBe(AssistantKeySource.COMMON)
      mockConfig({ keyEncryptionSecret: 'a-changed-secret-of-at-least-32-characters' })
      expect((await service.getCredential('alice')).source).toBe(AssistantKeySource.COMMON)
    })
  })
})
