import type { AssistantActionSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { cn } from '@lonestone/ui/lib/utils'
import { parseISO } from 'date-fns'
import { Check, Circle, ExternalLink, LoaderCircle, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { formatDate, formatDateWithTime } from '@/utils/date'

type ActionField = AssistantActionSchema['card']['fields'][number]
type ActionStep = AssistantActionSchema['steps'][number]

const EMAIL_PREFERENCE_FIELDS = new Set(['newContent', 'eventsReminders', 'recaps'])

interface AssistantActionCardProps {
  action: AssistantActionSchema
  /** This card is being confirmed: its final state is on its way */
  isConfirming: boolean
  /** Another answer is running, or the card is being cancelled */
  isDisabled: boolean
  /** Why the last confirmation or cancellation of this card failed */
  errorMessage: string | null
  onConfirm: () => void
  onCancel: () => void
  /** Called when a link of the card is followed, for example to close the panel on a phone */
  onNavigate: () => void
}

/** True once `expiresAt` is past, updated when it passes. Mount one per card (`key`). */
function useIsExpired(expiresAt: Date | string) {
  const expiresAtTime = new Date(expiresAt).getTime()
  const [isExpired, setIsExpired] = useState(() => Date.now() >= expiresAtTime)

  useEffect(() => {
    const delay = expiresAtTime - Date.now()
    if (delay <= 0) {
      return
    }
    const timeout = setTimeout(() => setIsExpired(true), delay)
    return () => clearTimeout(timeout)
  }, [expiresAtTime])

  return isExpired
}

/**
 * A change prepared by the assistant, shown from the data that will be saved (never from model
 * text). Only the "Confirm" button runs it: typing "yes" does nothing. Afterwards, the card shows
 * how it ended, with the steps done and not done.
 */
export function AssistantActionCard({ action, isConfirming, isDisabled, errorMessage, onConfirm, onCancel, onNavigate }: AssistantActionCardProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'assistant.action' })
  const { t: tSettings } = useTranslation('translation', { keyPrefix: 'settings-page' })
  const titleId = useId()
  const isExpired = useIsExpired(action.expiresAt)
  const status = action.status === 'pending' && isExpired ? 'expired' : action.status
  const isPending = status === 'pending' && !isConfirming
  const isDestructive = action.card.isDestructive
  const links = action.steps.flatMap(step => step.status === 'done' && step.link ? [step.link] : [])

  const formatValue = (field: ActionField, value: string | null | undefined) => {
    if (value === null || value === undefined || value === '') {
      return field.name === 'manager' ? t('values.manager-you') : t('values.empty')
    }
    if (field.name === 'gender') {
      return t(`values.gender.${value}`, { defaultValue: value })
    }
    if (field.name === 'primaryColor') {
      return tSettings(`theme.colors.${value}`, { defaultValue: value })
    }
    if (EMAIL_PREFERENCE_FIELDS.has(field.name)) {
      return t(`values.email.${value}`, { defaultValue: value })
    }
    if (field.name === 'tours') {
      return t(`values.tours.${value}`, { defaultValue: value })
    }
    if (/date$/i.test(field.name) && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      // A calendar date: parsed as local time, so that it shows the same day everywhere
      return formatDate(parseISO(value), i18n.language)
    }
    return value
  }

  return (
    <li>
      <article
        aria-labelledby={titleId}
        className={cn(
          'rounded-lg border bg-card px-3 py-3 text-sm text-card-foreground shadow-xs',
          isDestructive && 'border-destructive/60 bg-destructive/5',
        )}
      >
        <h3 id={titleId} className={cn('font-semibold', isDestructive && 'text-destructive')}>
          {t(`types.${action.type}`, { defaultValue: t('types.default') })}
        </h3>

        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {action.card.fields.map(field => (
            <div key={field.name} className="contents">
              <dt className="text-muted-foreground">{t(`fields.${field.name}`, { defaultValue: field.name })}</dt>
              <dd className="break-words">
                {field.oldValue !== undefined
                  ? (
                      <>
                        <del className="text-muted-foreground">
                          <span className="sr-only">{t('old-value')}</span>
                          {formatValue(field, field.oldValue)}
                        </del>
                        <span aria-hidden="true"> → </span>
                        <ins className="no-underline font-medium">
                          <span className="sr-only">{t('new-value')}</span>
                          {formatValue(field, field.newValue)}
                        </ins>
                      </>
                    )
                  : formatValue(field, field.newValue)}
              </dd>
            </div>
          ))}
        </dl>

        {action.card.alsoDeleted.length > 0 && (
          <div className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5">
            <p className="font-medium text-destructive">{t('also-deleted')}</p>
            <ul className="list-disc pl-5">
              {action.card.alsoDeleted.map(item => <li key={item}>{item}</li>)}
            </ul>
          </div>
        )}

        <div role="status" className="mt-3">
          <p className={cn('font-medium', (status === 'failed') && 'text-destructive', status === 'done' && 'text-green-700 dark:text-green-400')}>
            {isConfirming || status === 'running'
              ? (
                  <span className="flex items-center gap-1.5">
                    <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                    {t('status.running')}
                  </span>
                )
              : t(`status.${status}`, { context: action.reason ?? undefined })}
          </p>
          {isPending && (
            <p className="text-xs text-muted-foreground">
              {t('expires-at', { date: formatDateWithTime(new Date(action.expiresAt), i18n.language) })}
            </p>
          )}
        </div>

        {(status === 'done' || status === 'failed') && action.steps.length > 0 && action.reason !== 'data_changed' && (
          <ul className="mt-2 flex flex-col gap-1" aria-label={t('steps-label')}>
            {action.steps.map(step => <ActionStepItem key={step.name} step={step} />)}
          </ul>
        )}

        {errorMessage && <p role="alert" className="mt-2 text-destructive">{errorMessage}</p>}

        {isPending && (
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={isDisabled}>
              {t('cancel')}
            </Button>
            <Button type="button" variant={isDestructive ? 'destructive' : 'default'} size="sm" onClick={onConfirm} disabled={isDisabled}>
              {t('confirm')}
            </Button>
          </div>
        )}

        {links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {links.map(link => (
              <Button key={link.id} asChild variant="outline" size="sm">
                <Link to={`/members/${link.id}`} onClick={onNavigate}>
                  <ExternalLink />
                  <span>{t(`links.${link.type}`)}</span>
                </Link>
              </Button>
            ))}
          </div>
        )}
      </article>
    </li>
  )
}

function ActionStepItem({ step }: { step: ActionStep }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant.action' })
  const Icon = step.status === 'done' ? Check : step.status === 'failed' ? X : Circle

  return (
    <li className={cn('flex items-start gap-1.5', step.status === 'failed' && 'text-destructive', step.status === 'not_run' && 'text-muted-foreground')}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        {t(`steps.${step.name}`, { defaultValue: step.name })}
        {' — '}
        {t(`step-status.${step.status}`)}
        {step.error && <span className="text-xs">{` (${step.error})`}</span>}
      </span>
    </li>
  )
}
