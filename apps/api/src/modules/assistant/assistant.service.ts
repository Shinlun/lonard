import { EntityManager, raw } from '@mikro-orm/postgresql'
import { Injectable } from '@nestjs/common'
import { config } from '../../config/env.config'
import { arePersonalKeysAvailable, AssistantCredential, AssistantKeySource } from './assistant-api-key'
import { AssistantApiKeyService } from './assistant-api-key.service'
import { AssistantStatus, BudgetUsage, getAvailabilityStatus, getBudgetPeriod, getUsagePercent, isBudgetLimitReached } from './assistant-budget'
import { calculateUsageCost, MessageUsage } from './assistant-pricing'
import { AssistantUsage } from './assistant-usage.entity'
import { AssistantStatusDto } from './contracts/assistant.contract'

export interface AssistantAccess {
  status: AssistantStatus
  /** The key the account's calls use. Resolve it once per answer and keep it for all its calls. */
  credential: AssistantCredential
}

@Injectable()
export class AssistantService {
  constructor(
    private readonly em: EntityManager,
    private readonly apiKeyService: AssistantApiKeyService,
  ) {}

  /** Stores the usage of one model call, with the source of its key. */
  async recordUsage(userId: string, model: string, usage: MessageUsage, keySource = AssistantKeySource.COMMON): Promise<AssistantUsage> {
    const cost = calculateUsageCost(usage, model)
    const row = this.em.create(AssistantUsage, { userId, model, ...cost, keySource, createdAt: new Date() })
    await this.em.persistAndFlush(row)
    return row
  }

  /**
   * Consumption of the common key during the period containing `now`, for all accounts and for
   * `userId`. Calls made with a personal key are not counted.
   */
  async getBudgetUsage(userId: string, now = new Date()): Promise<BudgetUsage & { resetAt: Date }> {
    const period = getBudgetPeriod(now, config.assistant.budgetResetDay)
    const inPeriod = { createdAt: { $gte: period.start, $lt: period.end }, keySource: AssistantKeySource.COMMON }

    const [totalCostUsd, userCostUsd] = await Promise.all([
      this.sumCostUsd(inPeriod),
      this.sumCostUsd({ ...inPeriod, userId }),
    ])

    return {
      totalCostUsd,
      userCostUsd,
      monthlyBudgetUsd: config.assistant.monthlyBudgetUsd,
      userMonthlyBudgetUsd: config.assistant.userMonthlyBudgetUsd,
      resetAt: period.end,
    }
  }

  /** Whether Claude may be called for `userId` now, with `credential`. Check it before each model call. */
  async canCallModel(userId: string, credential: AssistantCredential, now = new Date()): Promise<boolean> {
    return (await this.evaluate(userId, credential, now)).status === AssistantStatus.AVAILABLE
  }

  /** The status and the key of the account: what an answer needs before it starts. */
  async getAccess(userId: string, now = new Date()): Promise<AssistantAccess> {
    const credential = await this.apiKeyService.getCredential(userId)
    const { status } = await this.evaluate(userId, credential, now)
    return { status, credential }
  }

  async getStatus(userId: string, now = new Date()): Promise<AssistantStatusDto> {
    const credential = await this.apiKeyService.getCredential(userId)
    return {
      ...await this.evaluate(userId, credential, now),
      keySource: credential.source,
      keyLastFour: credential.source === AssistantKeySource.PERSONAL ? credential.lastFour : null,
      isPersonalKeyAvailable: arePersonalKeysAvailable(),
    }
  }

  /**
   * With a personal key, the limits do not apply (even when one is reached) and the common key is
   * not needed: `usagePercent` is then 0.
   */
  private async evaluate(userId: string, credential: AssistantCredential, now: Date): Promise<Pick<AssistantStatusDto, 'status' | 'usagePercent' | 'resetAt'>> {
    const availability = getAvailabilityStatus({
      isEnabled: config.assistant.enabled,
      isDemo: config.env === 'demo',
      hasApiKey: !!credential.apiKey,
    })

    if (credential.source === AssistantKeySource.PERSONAL) {
      return {
        status: availability ?? AssistantStatus.AVAILABLE,
        usagePercent: 0,
        resetAt: getBudgetPeriod(now, config.assistant.budgetResetDay).end,
      }
    }

    const budget = await this.getBudgetUsage(userId, now)
    return {
      status: availability ?? (isBudgetLimitReached(budget) ? AssistantStatus.LIMIT_REACHED : AssistantStatus.AVAILABLE),
      usagePercent: getUsagePercent(budget),
      resetAt: budget.resetAt,
    }
  }

  private async sumCostUsd(where: Record<string, unknown>): Promise<number> {
    const result = await this.em
      .createQueryBuilder(AssistantUsage)
      .select(raw('coalesce(sum("costUsd"), 0) as total'))
      .where(where)
      .execute<{ total: number | string | null }>('get')
    return Number(result?.total ?? 0)
  }
}
