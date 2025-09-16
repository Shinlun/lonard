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

function getFormatString(locale: string) {
  if (locale.startsWith('en'))
    return 'MMMM d yyyy'
  if (locale.startsWith('kr'))
    return 'yyyy MMMM d'
  return 'd MMMM yyyy'
}

export function formatDate(date: Date, locale: string, formatString?: string) {
  return format(date, formatString ?? getFormatString(locale), { locale: getLocale(locale) })
}
