import { useTranslation } from 'react-i18next'

export default function CalendarPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'calendar-page' })

  return (
    <div>
      <h2 className="text-xl font-bold">{t('title')}</h2>
    </div>
  )
}
