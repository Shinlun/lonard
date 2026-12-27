import { MetadataStorage, ReferenceKind } from '@mikro-orm/core'
import { config } from '../../../config/env.config'
import { AssistantCredential, AssistantKeySource } from '../assistant-api-key'
import { AssistantStatus } from '../assistant-budget'
import { ASSISTANT_MODEL } from '../assistant-pricing'
import { AssistantUsage } from '../assistant-usage.entity'
import { AssistantService } from '../assistant.service'

const NOW = new Date('2026-03-15T12:00:00Z')

describe('assistantService', () => {
  const execute = jest.fn()
  const where = jest.fn(() => ({ execute }))
  const em = {
    create: jest.fn((_entity: unknown, data: object) => data),
    persistAndFlush: jest.fn(),
    createQueryBuilder: jest.fn(() => ({ select: () => ({ where }) })),
  }
  let credential: AssistantCredential
  const apiKeyService = { getCredential: jest.fn(async () => credential) }
  const service = new AssistantService(em as never, apiKeyService as never)
  const COMMON: AssistantCredential = { source: AssistantKeySource.COMMON, apiKey: 'test-key' }
  const PERSONAL: AssistantCredential = { source: AssistantKeySource.PERSONAL, apiKey: 'sk-ant-api03-personal-abcd', lastFour: 'abcd' }

  /** Mocks the sums: the first query is the common total, the second the account's. */
  function mockCosts(totalCostUsd: number, userCostUsd: number) {
    execute.mockResolvedValueOnce({ total: String(totalCostUsd) }).mockResolvedValueOnce({ total: userCostUsd })
  }

  function mockAssistantConfig(assistant: Partial<typeof config.assistant>, env: typeof config.env = 'production') {
    jest.replaceProperty(config, 'assistant', {
      enabled: true,
      anthropicApiKey: 'test-key',
      monthlyBudgetUsd: 100,
      userMonthlyBudgetUsd: 20,
      budgetResetDay: 1,
      keyEncryptionSecret: undefined,
      ...assistant,
    })
    jest.replaceProperty(config, 'env', env)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.restoreAllMocks()
    credential = COMMON
  })

  it('is available below both limits', async () => {
    mockAssistantConfig({})
    mockCosts(50, 5)
    expect(await service.getStatus('user-1', NOW)).toEqual({
      status: AssistantStatus.AVAILABLE,
      usagePercent: 50,
      resetAt: new Date('2026-04-01T00:00:00Z'),
      keySource: AssistantKeySource.COMMON,
      keyLastFour: null,
      isPersonalKeyAvailable: false,
    })
  })

  it('counts the whole period and the common key only, the account filtered by its id', async () => {
    mockAssistantConfig({ budgetResetDay: 10 })
    mockCosts(0, 0)
    await service.getStatus('user-1', NOW)
    const inPeriod = { createdAt: { $gte: new Date('2026-03-10T00:00:00Z'), $lt: new Date('2026-04-10T00:00:00Z') }, keySource: AssistantKeySource.COMMON }
    expect(where).toHaveBeenNthCalledWith(1, inPeriod)
    expect(where).toHaveBeenNthCalledWith(2, { ...inPeriod, userId: 'user-1' })
  })

  it('reaches the account limit', async () => {
    mockAssistantConfig({})
    mockCosts(20, 20)
    expect(await service.getStatus('user-1', NOW)).toMatchObject({ status: AssistantStatus.LIMIT_REACHED, usagePercent: 100 })
    mockCosts(20, 20)
    expect(await service.canCallModel('user-1', COMMON, NOW)).toBe(false)
  })

  it('reaches the common limit', async () => {
    mockAssistantConfig({})
    mockCosts(100, 1)
    expect(await service.getStatus('user-1', NOW)).toMatchObject({ status: AssistantStatus.LIMIT_REACHED, usagePercent: 100 })
  })

  it('is disabled without the flag or without a key', async () => {
    mockAssistantConfig({ enabled: false })
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DISABLED)

    mockAssistantConfig({ anthropicApiKey: undefined })
    credential = { source: AssistantKeySource.COMMON, apiKey: undefined }
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DISABLED)
    mockCosts(0, 0)
    expect(await service.canCallModel('user-1', credential, NOW)).toBe(false)
  })

  it('is available in demo when enabled with a key, within the limits and without personal keys', async () => {
    mockAssistantConfig({ keyEncryptionSecret: 'x'.repeat(32) }, 'demo')
    mockCosts(0, 0)
    expect(await service.getStatus('user-1', NOW)).toMatchObject({ status: AssistantStatus.AVAILABLE, isPersonalKeyAvailable: false })
    mockCosts(0, 0)
    expect(await service.canCallModel('user-1', COMMON, NOW)).toBe(true)
    mockCosts(100, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.LIMIT_REACHED)
  })

  it('shows the demo status in demo without the flag or without a key', async () => {
    mockAssistantConfig({ enabled: false }, 'demo')
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DEMO)

    mockAssistantConfig({ anthropicApiKey: undefined }, 'demo')
    credential = { source: AssistantKeySource.COMMON, apiKey: undefined }
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DEMO)
    mockCosts(0, 0)
    expect(await service.canCallModel('user-1', credential, NOW)).toBe(false)
  })

  it('records one usage row with its cost, from the common key by default', async () => {
    const row = await service.recordUsage('user-1', ASSISTANT_MODEL, { input_tokens: 1_000_000, output_tokens: 0 })
    expect(row).toMatchObject({ userId: 'user-1', model: ASSISTANT_MODEL, inputTokens: 1_000_000, costUsd: 2, keySource: AssistantKeySource.COMMON })
    expect(em.persistAndFlush).toHaveBeenCalledWith(row)
  })

  it('records the key source of a personal key', async () => {
    const row = await service.recordUsage('user-1', ASSISTANT_MODEL, { input_tokens: 1000, output_tokens: 0 }, AssistantKeySource.PERSONAL)
    expect(row).toMatchObject({ keySource: AssistantKeySource.PERSONAL })
  })

  describe('with a personal key', () => {
    beforeEach(() => {
      credential = PERSONAL
    })

    it('is available even when both limits are reached, and reads no consumption', async () => {
      mockAssistantConfig({ keyEncryptionSecret: 'x'.repeat(32) })
      expect(await service.getStatus('user-1', NOW)).toEqual({
        status: AssistantStatus.AVAILABLE,
        usagePercent: 0,
        resetAt: new Date('2026-04-01T00:00:00Z'),
        keySource: AssistantKeySource.PERSONAL,
        keyLastFour: 'abcd',
        isPersonalKeyAvailable: true,
      })
      expect(await service.canCallModel('user-1', PERSONAL, NOW)).toBe(true)
      expect(execute).not.toHaveBeenCalled()
    })

    it('is available without a common key', async () => {
      mockAssistantConfig({ anthropicApiKey: undefined })
      expect((await service.getAccess('user-1', NOW))).toEqual({ status: AssistantStatus.AVAILABLE, credential: PERSONAL })
    })

    it('stays disabled without the flag', async () => {
      mockAssistantConfig({ enabled: false })
      expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DISABLED)
      expect(await service.canCallModel('user-1', PERSONAL, NOW)).toBe(false)
    })
  })

  it('applies the limits again once the key is deleted', async () => {
    mockAssistantConfig({})
    mockCosts(100, 20)
    expect(await service.canCallModel('user-1', COMMON, NOW)).toBe(false)
  })

  it('keeps usage rows independent of accounts and conversations (no relation to cascade)', () => {
    const meta = MetadataStorage.getMetadataFromDecorator(AssistantUsage)
    const properties = Object.values(meta.properties as Record<string, { name: string, kind?: ReferenceKind }>)
    const relations = properties.filter(({ kind }) => kind !== undefined && kind !== ReferenceKind.SCALAR)
    expect(relations).toEqual([])
    expect(properties.map(({ name }) => name)).toContain('userId')
  })
})
