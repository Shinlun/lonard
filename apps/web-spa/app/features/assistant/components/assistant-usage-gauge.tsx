import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'

/** The higher of the account's and the common consumption only: never amounts or which limit. */
const HIGH_USAGE_PERCENT = 80

export function AssistantUsageGauge({ usagePercent }: { usagePercent: number }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant' })
  const isHigh = usagePercent >= HIGH_USAGE_PERCENT
  const label = t('usage', { percent: usagePercent })

  return (
    <div className="flex items-center gap-2 px-4 py-1.5" title={label}>
      <div
        role="meter"
        aria-label={t('usage-label')}
        aria-valuenow={usagePercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={label}
        className={cn('h-1 flex-1 overflow-hidden rounded-full bg-muted', isHigh && 'h-1.5')}
      >
        <div
          className={cn('h-full rounded-full', isHigh ? 'bg-amber-500' : 'bg-muted-foreground/30')}
          style={{ width: `${usagePercent}%` }}
        />
      </div>
      {isHigh && <span className="text-xs font-medium text-amber-700 dark:text-amber-400" aria-hidden="true">{label}</span>}
    </div>
  )
}
