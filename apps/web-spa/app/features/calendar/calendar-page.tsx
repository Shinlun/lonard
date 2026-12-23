import { Calendar as CalendarIcon } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import Calendar from './calendar'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'calendar',
    href: '/calendar',
  }),
}

export default function CalendarPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'calendar-page' })

  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <CalendarIcon />
        {t('title')}
      </h2>

      <div className="h-full">
        <Calendar />
      </div>
    </div>
  )
}
