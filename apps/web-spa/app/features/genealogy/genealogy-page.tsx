import { TreePine } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import GenealogyTree from './components/genealogy-tree'

export default function GenealogyPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'genealogy-page' })

  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold">
        <TreePine />
        {t('title')}
      </h2>

      <GenealogyTree />
    </div>
  )
}
