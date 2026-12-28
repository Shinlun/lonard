import { format } from 'date-fns'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'

function getLocale(locale: string) {
  if (locale.startsWith('fr'))
    return fr
  if (locale.startsWith('en'))
    return enGB
  if (locale.startsWith('it'))
    return it
  if (locale.startsWith('kr'))
    return ko
  if (locale.startsWith('pl'))
    return pl

  return fr
}

function getFormatString(locale: string, mode: 'long' | 'short' = 'long') {
  if (locale.startsWith('en'))
    return mode === 'long' ? 'MMMM d yyyy' : 'MMMM d'
  if (locale.startsWith('kr'))
    return mode === 'long' ? 'yyyy년 MMMM d일' : 'MMMM d일'
  return mode === 'long' ? 'd MMMM yyyy' : 'd MMMM'
}

function getFormatStringWithTime(locale: string, mode: 'long' | 'short' = 'short') {
  const monthFormat = mode === 'long' ? 'MMMM' : 'MMM'
  if (locale.startsWith('en'))
    return `${monthFormat} d yyyy hh:mm a`
  if (locale.startsWith('kr'))
    return `yyyy년 ${monthFormat} d일 HH:mm`
  return `d ${monthFormat} yyyy HH:mm`
}

export function formatDate(date: Date, locale: string, formatString?: string) {
  return format(date, formatString ?? getFormatString(locale), { locale: getLocale(locale) })
}

export function formatUpcomingEvent(date: Date, locale: string) {
  return format(date, getFormatString(locale, 'short'), { locale: getLocale(locale) })
}

export function formatDateWithTime(date: Date, locale: string, mode: 'long' | 'short' = 'short', formatString?: string) {
  return format(date, formatString ?? getFormatStringWithTime(locale, mode), { locale: getLocale(locale) })
}

export function formatDuration(durationInSeconds: number) {
  const duration = Math.round(durationInSeconds ?? 0)

  const hours = Math.floor(duration / 3600)
  const minutes = Math.floor((duration % 3600) / 60)
  const seconds = duration % 60

  let durationStr = ''

  if (hours > 0) {
    durationStr += `${hours.toString().padStart(2, '0')}:`
  }

  durationStr += `${minutes.toString().padStart(2, '0')}:`
  durationStr += `${seconds.toString().padStart(2, '0')}`

  return durationStr
}
