import { House } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'

export default function HomePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'home-page' })

  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold">
        <House />
        {t('title')}
      </h2>
    </div>
  )
}
