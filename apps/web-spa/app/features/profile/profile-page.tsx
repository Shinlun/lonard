import { useTranslation } from 'react-i18next'

export default function ProfilePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'profile-page' })

  return (
    <div>
      <h2 className="text-xl font-bold">{t('title')}</h2>
    </div>
  )
}
