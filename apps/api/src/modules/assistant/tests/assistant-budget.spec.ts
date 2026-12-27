import { AssistantStatus, getAvailabilityStatus, getBudgetPeriod, getUsagePercent, isBudgetLimitReached } from '../assistant-budget'

const utc = (iso: string) => new Date(`${iso}Z`)

describe('getBudgetPeriod', () => {
  it('starts on the reset day of the current month once it is reached', () => {
    expect(getBudgetPeriod(utc('2026-03-15T10:00:00'), 10)).toEqual({ start: utc('2026-03-10T00:00:00'), end: utc('2026-04-10T00:00:00') })
  })

  it('starts on the reset day of the previous month before it is reached', () => {
    expect(getBudgetPeriod(utc('2026-03-05T10:00:00'), 10)).toEqual({ start: utc('2026-02-10T00:00:00'), end: utc('2026-03-10T00:00:00') })
  })

  it('starts exactly at midnight of the reset day', () => {
    expect(getBudgetPeriod(utc('2026-03-10T00:00:00'), 10).start).toEqual(utc('2026-03-10T00:00:00'))
    expect(getBudgetPeriod(utc('2026-03-09T23:59:59'), 10).end).toEqual(utc('2026-03-10T00:00:00'))
  })

  it('crosses the year', () => {
    expect(getBudgetPeriod(utc('2026-01-03T00:00:00'), 5)).toEqual({ start: utc('2025-12-05T00:00:00'), end: utc('2026-01-05T00:00:00') })
    expect(getBudgetPeriod(utc('2026-12-20T00:00:00'), 5)).toEqual({ start: utc('2026-12-05T00:00:00'), end: utc('2027-01-05T00:00:00') })
  })

  it('starts on the last day of a short month', () => {
    // February 2026 has 28 days
    expect(getBudgetPeriod(utc('2026-02-28T12:00:00'), 31)).toEqual({ start: utc('2026-02-28T00:00:00'), end: utc('2026-03-31T00:00:00') })
    expect(getBudgetPeriod(utc('2026-02-27T12:00:00'), 31)).toEqual({ start: utc('2026-01-31T00:00:00'), end: utc('2026-02-28T00:00:00') })
    // April has 30 days
    expect(getBudgetPeriod(utc('2026-04-30T08:00:00'), 31)).toEqual({ start: utc('2026-04-30T00:00:00'), end: utc('2026-05-31T00:00:00') })
    // Leap year
    expect(getBudgetPeriod(utc('2028-02-29T08:00:00'), 30)).toEqual({ start: utc('2028-02-29T00:00:00'), end: utc('2028-03-30T00:00:00') })
  })

  it('returns to the configured day after a short month', () => {
    expect(getBudgetPeriod(utc('2026-03-29T12:00:00'), 30)).toEqual({ start: utc('2026-02-28T00:00:00'), end: utc('2026-03-30T00:00:00') })
    expect(getBudgetPeriod(utc('2026-03-30T12:00:00'), 30).start).toEqual(utc('2026-03-30T00:00:00'))
  })
})

describe('budget limits', () => {
  const budgets = { monthlyBudgetUsd: 100, userMonthlyBudgetUsd: 20 }

  it('is not reached below both limits', () => {
    const usage = { ...budgets, totalCostUsd: 50, userCostUsd: 5 }
    expect(isBudgetLimitReached(usage)).toBe(false)
    expect(getUsagePercent(usage)).toBe(50)
  })

  it('is reached by the account limit alone', () => {
    const usage = { ...budgets, totalCostUsd: 30, userCostUsd: 20 }
    expect(isBudgetLimitReached(usage)).toBe(true)
    expect(getUsagePercent(usage)).toBe(100)
  })

  it('is reached by the common limit alone', () => {
    const usage = { ...budgets, totalCostUsd: 100.5, userCostUsd: 0 }
    expect(isBudgetLimitReached(usage)).toBe(true)
    expect(getUsagePercent(usage)).toBe(100)
  })

  it('reports the higher percentage, capped at 100', () => {
    expect(getUsagePercent({ ...budgets, totalCostUsd: 10, userCostUsd: 15 })).toBe(75)
    expect(getUsagePercent({ ...budgets, totalCostUsd: 250, userCostUsd: 0 })).toBe(100)
  })

  it('treats a zero budget as reached', () => {
    const usage = { monthlyBudgetUsd: 0, userMonthlyBudgetUsd: 20, totalCostUsd: 0, userCostUsd: 0 }
    expect(isBudgetLimitReached(usage)).toBe(true)
    expect(getUsagePercent(usage)).toBe(100)
  })
})

describe('getAvailabilityStatus', () => {
  it.each([
    [{ isEnabled: false, isDemo: false, hasApiKey: true }, AssistantStatus.DISABLED],
    [{ isEnabled: false, isDemo: true, hasApiKey: true }, AssistantStatus.DEMO],
    [{ isEnabled: false, isDemo: true, hasApiKey: false }, AssistantStatus.DEMO],
    [{ isEnabled: true, isDemo: false, hasApiKey: false }, AssistantStatus.DISABLED],
    [{ isEnabled: true, isDemo: true, hasApiKey: false }, AssistantStatus.DEMO],
    [{ isEnabled: true, isDemo: true, hasApiKey: true }, null],
    [{ isEnabled: true, isDemo: false, hasApiKey: true }, null],
  ])('%o gives %s', (input, expected) => {
    expect(getAvailabilityStatus(input)).toBe(expected)
  })
})
