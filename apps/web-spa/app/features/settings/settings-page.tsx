import { Settings } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'settings',
    href: '/settings',
  }),
}

export default function SettingsPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'settings-page' })
  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <Settings />
        {t('title')}
      </h2>
    </div>
  )
}
