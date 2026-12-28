import { describe, expect, it } from 'vitest'
import { formatDate, formatDateWithTime, formatUpcomingEvent } from './date'

// Local time, as in the app: the result does not depend on the time zone
const date = new Date(2026, 11, 28, 18, 6)

describe('korean dates', () => {
  it('puts the unit after the year, the month and the day', () => {
    expect(formatDate(date, 'kr')).toBe('2026년 12월 28일')
    expect(formatUpcomingEvent(date, 'kr')).toBe('12월 28일')
  })

  it.each(['short', 'long'] as const)('formats the date and time in %s mode', (mode) => {
    expect(formatDateWithTime(date, 'kr', mode)).toBe('2026년 12월 28일 18:06')
  })

  it('keeps a custom format', () => {
    expect(formatDate(date, 'kr', 'yyyy-MM-dd')).toBe('2026-12-28')
  })
})

describe('dates of the other languages', () => {
  it.each([
    ['en', 'December 28 2026', 'December 28', 'Dec 28 2026 06:06 PM', 'December 28 2026 06:06 PM'],
    ['fr', '28 décembre 2026', '28 décembre', '28 déc. 2026 18:06', '28 décembre 2026 18:06'],
    ['it', '28 dicembre 2026', '28 dicembre', '28 dic 2026 18:06', '28 dicembre 2026 18:06'],
    ['pl', '28 grudnia 2026', '28 grudnia', '28 gru 2026 18:06', '28 grudnia 2026 18:06'],
  ])('does not change them in %s', (locale, long, short, shortWithTime, longWithTime) => {
    expect(formatDate(date, locale)).toBe(long)
    expect(formatUpcomingEvent(date, locale)).toBe(short)
    expect(formatDateWithTime(date, locale)).toBe(shortWithTime)
    expect(formatDateWithTime(date, locale, 'long')).toBe(longWithTime)
  })
})
