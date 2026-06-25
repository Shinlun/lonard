import { Network } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import GenealogyTree from './components/genealogy-tree'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'genealogy',
    href: '/genealogy',
  }),
}

export default function GenealogyPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'genealogy-page' })

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <Network />
        {t('title')}
      </h2>

      <GenealogyTree />
    </div>
  )
}
