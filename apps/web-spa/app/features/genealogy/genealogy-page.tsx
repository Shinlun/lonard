import { useTranslation } from 'react-i18next'

export default function GenealogyPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'genealogy-page' })

  return (
    <div>
      <h2 className="text-xl font-bold">{t('title')}</h2>
    </div>
  )
}
