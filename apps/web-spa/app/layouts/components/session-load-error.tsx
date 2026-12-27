import { Button } from '@lonestone/ui/components/primitives/button'
import { Loader2 } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'

interface SessionLoadErrorProps {
  isRetrying: boolean
  onRetry: () => void
}

export function SessionLoadError({ isRetrying, onRetry }: SessionLoadErrorProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'session-load-error' })

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center text-foreground">
      <div role="alert" className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <Button type="button" disabled={isRetrying} onClick={onRetry}>
        {isRetrying && <Loader2 className="h-4 w-4 animate-spin" />}
        {t('retry')}
      </Button>
    </main>
  )
}
