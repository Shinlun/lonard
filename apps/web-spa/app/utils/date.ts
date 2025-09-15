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

export function formatDate(date: Date, locale: string, formatString: string = 'd MMMM yyyy') {
  return format(date, formatString, { locale: getLocale(locale) })
}
