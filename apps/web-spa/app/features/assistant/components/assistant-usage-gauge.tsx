import { KeyRound } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'

/** The higher of the account's and the common consumption only: never amounts or which limit. */
const HIGH_USAGE_PERCENT = 80

/** With a personal key, the limits do not apply: no gauge, only which key answers. */
export function AssistantUsageGauge({ usagePercent, hasPersonalKey }: { usagePercent: number, hasPersonalKey: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant' })
  if (hasPersonalKey) {
    return (
      <div className="flex items-center gap-1.5 px-4 py-1.5 text-xs text-muted-foreground">
        <KeyRound className="size-3" aria-hidden="true" />
        <span>{t('personal-key')}</span>
      </div>
    )
  }
  const isHigh = usagePercent >= HIGH_USAGE_PERCENT
  const label = t('usage', { percent: usagePercent })

  // The label is always shown, so that an empty gauge (0 %) reads as a measure and not as a broken line
  return (
    <div className="flex items-center gap-2 px-4 py-1.5">
      <div
        role="meter"
        aria-label={t('usage-label')}
        aria-valuenow={usagePercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={label}
        className={cn('h-1 flex-1 overflow-hidden rounded-full bg-muted-foreground/15', isHigh && 'h-1.5')}
      >
        <div
          className={cn('h-full rounded-full', isHigh ? 'bg-amber-500' : 'bg-muted-foreground/50')}
          style={{ width: `${usagePercent}%` }}
        />
      </div>
      <span
        aria-hidden="true"
        className={cn('shrink-0 text-xs tabular-nums', isHigh ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}
      >
        {label}
      </span>
    </div>
  )
}
