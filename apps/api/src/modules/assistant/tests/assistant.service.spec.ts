import { MetadataStorage, ReferenceKind } from '@mikro-orm/core'
import { config } from '../../../config/env.config'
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
  const service = new AssistantService(em as never)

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
      ...assistant,
    })
    jest.replaceProperty(config, 'env', env)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.restoreAllMocks()
  })

  it('is available below both limits', async () => {
    mockAssistantConfig({})
    mockCosts(50, 5)
    expect(await service.getStatus('user-1', NOW)).toEqual({
      status: AssistantStatus.AVAILABLE,
      usagePercent: 50,
      resetAt: new Date('2026-04-01T00:00:00Z'),
    })
  })

  it('counts the whole period, the account filtered by its id only', async () => {
    mockAssistantConfig({ budgetResetDay: 10 })
    mockCosts(0, 0)
    await service.getStatus('user-1', NOW)
    const inPeriod = { createdAt: { $gte: new Date('2026-03-10T00:00:00Z'), $lt: new Date('2026-04-10T00:00:00Z') } }
    expect(where).toHaveBeenNthCalledWith(1, inPeriod)
    expect(where).toHaveBeenNthCalledWith(2, { ...inPeriod, userId: 'user-1' })
  })

  it('reaches the account limit', async () => {
    mockAssistantConfig({})
    mockCosts(20, 20)
    expect(await service.getStatus('user-1', NOW)).toMatchObject({ status: AssistantStatus.LIMIT_REACHED, usagePercent: 100 })
    mockCosts(20, 20)
    expect(await service.canCallModel('user-1', NOW)).toBe(false)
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
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DISABLED)
    mockCosts(0, 0)
    expect(await service.canCallModel('user-1', NOW)).toBe(false)
  })

  it('is in demo when NODE_ENV is demo, even with a key', async () => {
    mockAssistantConfig({}, 'demo')
    mockCosts(0, 0)
    expect((await service.getStatus('user-1', NOW)).status).toBe(AssistantStatus.DEMO)
    mockCosts(0, 0)
    expect(await service.canCallModel('user-1', NOW)).toBe(false)
  })

  it('records one usage row with its cost', async () => {
    const row = await service.recordUsage('user-1', ASSISTANT_MODEL, { input_tokens: 1_000_000, output_tokens: 0 })
    expect(row).toMatchObject({ userId: 'user-1', model: ASSISTANT_MODEL, inputTokens: 1_000_000, costUsd: 2 })
    expect(em.persistAndFlush).toHaveBeenCalledWith(row)
  })

  it('keeps usage rows independent of accounts and conversations (no relation to cascade)', () => {
    const meta = MetadataStorage.getMetadataFromDecorator(AssistantUsage)
    const properties = Object.values(meta.properties as Record<string, { name: string, kind?: ReferenceKind }>)
    const relations = properties.filter(({ kind }) => kind !== undefined && kind !== ReferenceKind.SCALAR)
    expect(relations).toEqual([])
    expect(properties.map(({ name }) => name)).toContain('userId')
  })
})
