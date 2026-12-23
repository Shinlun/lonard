export enum AssistantStatus {
  AVAILABLE = 'available',
  LIMIT_REACHED = 'limit_reached',
  DEMO = 'demo',
  DISABLED = 'disabled',
}

export interface BudgetPeriod {
  start: Date
  /** Start of the next period, which is the reset date */
  end: Date
}

function periodStartInMonth(year: number, month: number, resetDay: number): Date {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(resetDay, daysInMonth)))
}

/**
 * The period containing `now`, in UTC. It starts on `resetDay` of the month, or on the last
 * day of the month when the month is shorter.
 */
export function getBudgetPeriod(now: Date, resetDay: number): BudgetPeriod {
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const startThisMonth = periodStartInMonth(year, month, resetDay)

  if (now >= startThisMonth)
    return { start: startThisMonth, end: periodStartInMonth(year, month + 1, resetDay) }

  return { start: periodStartInMonth(year, month - 1, resetDay), end: startThisMonth }
}

export interface BudgetUsage {
  /** Spent by all accounts during the period, in USD */
  totalCostUsd: number
  /** Spent by the account during the period, in USD */
  userCostUsd: number
  monthlyBudgetUsd: number
  userMonthlyBudgetUsd: number
}

function percentOf(cost: number, budget: number): number {
  return budget > 0 ? (cost / budget) * 100 : 100
}

/** True when the account's limit or the common limit is reached. */
export function isBudgetLimitReached(usage: BudgetUsage): boolean {
  return usage.totalCostUsd >= usage.monthlyBudgetUsd || usage.userCostUsd >= usage.userMonthlyBudgetUsd
}

/** The higher of the account's and the common percentage, capped at 100. */
export function getUsagePercent(usage: BudgetUsage): number {
  const percent = Math.max(
    percentOf(usage.totalCostUsd, usage.monthlyBudgetUsd),
    percentOf(usage.userCostUsd, usage.userMonthlyBudgetUsd),
  )
  return Math.min(100, Math.floor(percent))
}

export interface AvailabilityInput {
  isEnabled: boolean
  isDemo: boolean
  hasApiKey: boolean
}

/** Status before the limits: `null` means the assistant can call Claude, if the limits allow it. */
export function getAvailabilityStatus({ isEnabled, isDemo, hasApiKey }: AvailabilityInput): AssistantStatus.DISABLED | AssistantStatus.DEMO | null {
  if (!isEnabled)
    return AssistantStatus.DISABLED
  // In demo, Claude is never called, with or without a key
  if (isDemo)
    return AssistantStatus.DEMO
  if (!hasApiKey)
    return AssistantStatus.DISABLED
  return null
}
