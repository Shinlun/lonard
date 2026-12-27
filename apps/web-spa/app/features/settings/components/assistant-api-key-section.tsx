import { Button } from '@lonestone/ui/components/primitives/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@lonestone/ui/components/primitives/dialog'
import { Input } from '@lonestone/ui/components/primitives/input'
import { Label } from '@lonestone/ui/components/primitives/label'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { ExternalLink, Sparkles } from '@lonestone/ui/icons'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssistantStatus, useDeleteAssistantApiKey, useSetAssistantApiKey } from '@/features/assistant/utils/assistant-queries'

export const ASSISTANT_SETTINGS_ANCHOR = 'assistant'
const CLAUDE_CONSOLE_KEYS_URL = 'https://platform.claude.com/keys/api-keys'

/** Error codes of `PUT /assistant/api-key` with their own message; any other one gets the generic message. */
const KNOWN_ERROR_CODES = [
  'ASSISTANT_API_KEY_INVALID_FORMAT',
  'ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN',
  'ASSISTANT_API_KEY_INVALID',
  'ASSISTANT_API_KEY_CHECK_FAILED',
  'ASSISTANT_BUSY',
]

type PendingChange = { type: 'save', apiKey: string } | { type: 'delete' }

/**
 * The personal Claude Console key: added, replaced or deleted after a confirmation, since each
 * change deletes the conversation. Hidden when the API cannot store one (demo, assistant
 * disabled, no encryption secret).
 */
export function AssistantApiKeySection({ isEnabled }: { isEnabled: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'settings-page.assistant' })
  const inputId = useId()
  const errorId = useId()
  const [draft, setDraft] = useState('')
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null)

  const { data: status } = useAssistantStatus(isEnabled)
  const setApiKey = useSetAssistantApiKey()
  const deleteApiKey = useDeleteAssistantApiKey()

  if (!status?.isPersonalKeyAvailable) {
    return null
  }

  const hasPersonalKey = status.keySource === 'personal'
  const isPending = setApiKey.isPending || deleteApiKey.isPending
  const failedCode = setApiKey.error?.message ?? deleteApiKey.error?.message ?? null
  const errorMessage = failedCode
    ? t(`errors.${KNOWN_ERROR_CODES.includes(failedCode) ? failedCode : 'UNKNOWN'}`)
    : null

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const apiKey = draft.trim()
    if (apiKey) {
      setPendingChange({ type: 'save', apiKey })
    }
  }

  const handleConfirm = () => {
    if (!pendingChange) {
      return
    }
    setApiKey.reset()
    deleteApiKey.reset()
    const onSettled = () => setPendingChange(null)
    if (pendingChange.type === 'save') {
      setApiKey.mutate(pendingChange.apiKey, {
        onSuccess: () => {
          setDraft('')
          toast.success(t(hasPersonalKey ? 'replaced' : 'added'))
        },
        onSettled,
      })
    }
    else {
      deleteApiKey.mutate(undefined, {
        onSuccess: () => toast.success(t('deleted')),
        onSettled,
      })
    }
  }

  const confirmKey = pendingChange?.type === 'delete' ? 'delete' : hasPersonalKey ? 'replace' : 'add'

  return (
    <div id={ASSISTANT_SETTINGS_ANCHOR} className="flex scroll-mt-24 flex-col gap-2 text-foreground">
      <h2 className="text-lg flex items-center gap-2">
        <Sparkles className="w-4 h-4" />
        {t('title')}
      </h2>
      <Separator className="mb-4" />
      <div className="flex max-w-2xl flex-col gap-2 text-sm text-muted-foreground">
        <p>{t('description')}</p>
        <p>{t('billing')}</p>
        <p>{t('subscription-warning')}</p>
        <a
          href={CLAUDE_CONSOLE_KEYS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-1 font-medium text-foreground underline underline-offset-4"
        >
          {t('console-link')}
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      <p className="mt-2 text-sm">
        {hasPersonalKey && status.keyLastFour
          ? t('current-key', { lastFour: status.keyLastFour })
          : t('no-key')}
      </p>

      <form className="flex max-w-2xl flex-col gap-2" onSubmit={handleSubmit}>
        <Label htmlFor={inputId} className="text-sm font-normal">
          {t(hasPersonalKey ? 'replace-label' : 'add-label')}
        </Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={inputId}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-api…"
            value={draft}
            onChange={event => setDraft(event.target.value)}
            aria-invalid={Boolean(setApiKey.error)}
            aria-describedby={errorMessage ? errorId : undefined}
            className="min-w-60 flex-1"
          />
          <Button type="submit" disabled={isPending || !draft.trim()}>
            {t(hasPersonalKey ? 'replace' : 'add')}
          </Button>
          {hasPersonalKey && (
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setPendingChange({ type: 'delete' })}>
              {t('delete')}
            </Button>
          )}
        </div>
        {errorMessage && (
          <p id={errorId} role="alert" className="text-sm font-medium text-red-500">{errorMessage}</p>
        )}
      </form>

      <Dialog open={pendingChange !== null} onOpenChange={isOpen => !isOpen && !isPending && setPendingChange(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(`confirm.${confirmKey}.title`)}</DialogTitle>
            <DialogDescription>{t(`confirm.${confirmKey}.description`)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isPending}>{t('confirm.cancel')}</Button>
            </DialogClose>
            <Button
              type="button"
              variant={pendingChange?.type === 'delete' ? 'destructive' : 'default'}
              onClick={handleConfirm}
              disabled={isPending}
            >
              {t(`confirm.${confirmKey}.confirm`)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
