import { useTranslation } from 'react-i18next'

export default function TimelinePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'timeline-page' })

  return (
    <div>
      <h2 className="text-xl font-bold">{t('title')}</h2>
    </div>
  )
}
