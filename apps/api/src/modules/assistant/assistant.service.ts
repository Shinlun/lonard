import { EntityManager, raw } from '@mikro-orm/postgresql'
import { Injectable } from '@nestjs/common'
import { config } from '../../config/env.config'
import { getAssistantApiKey } from './assistant-api-key'
import { AssistantStatus, BudgetUsage, getAvailabilityStatus, getBudgetPeriod, getUsagePercent, isBudgetLimitReached } from './assistant-budget'
import { calculateUsageCost, MessageUsage } from './assistant-pricing'
import { AssistantUsage } from './assistant-usage.entity'
import { AssistantStatusDto } from './contracts/assistant.contract'

@Injectable()
export class AssistantService {
  constructor(private readonly em: EntityManager) {}

  /** Stores the usage of one model call. */
  async recordUsage(userId: string, model: string, usage: MessageUsage): Promise<AssistantUsage> {
    const cost = calculateUsageCost(usage, model)
    const row = this.em.create(AssistantUsage, { userId, model, ...cost, createdAt: new Date() })
    await this.em.persistAndFlush(row)
    return row
  }

  /** Consumption of the period containing `now`, for all accounts and for `userId`. */
  async getBudgetUsage(userId: string, now = new Date()): Promise<BudgetUsage & { resetAt: Date }> {
    const period = getBudgetPeriod(now, config.assistant.budgetResetDay)
    const inPeriod = { createdAt: { $gte: period.start, $lt: period.end } }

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

  /** Whether Claude may be called for `userId` now. Check it before each model call. */
  async canCallModel(userId: string, now = new Date()): Promise<boolean> {
    return (await this.getStatus(userId, now)).status === AssistantStatus.AVAILABLE
  }

  async getStatus(userId: string, now = new Date()): Promise<AssistantStatusDto> {
    const budget = await this.getBudgetUsage(userId, now)
    const availability = getAvailabilityStatus({
      isEnabled: config.assistant.enabled,
      isDemo: config.env === 'demo',
      hasApiKey: !!getAssistantApiKey(),
    })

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
