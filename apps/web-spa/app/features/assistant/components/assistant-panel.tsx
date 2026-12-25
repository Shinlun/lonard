import type { AssistantActionSchema, AssistantConversationSchema, AssistantStatusSchema } from '@lonestone/openapi-generator'
import type { AssistantChatError, PendingExchange } from '../hooks/use-assistant-chat'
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
import { Textarea } from '@lonestone/ui/components/primitives/textarea'
import { RotateCcw, SendHorizontal, SquarePen, X } from 'lucide-react'
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ASSISTANT_SETTINGS_ANCHOR } from '@/features/settings/components/assistant-api-key-section'
import { formatDate } from '@/utils/date'
import { useAssistantConversation, useCancelAssistantAction, useDeleteAssistantConversation } from '../utils/assistant-queries'
import { AssistantActionCard } from './assistant-action-card'
import { AssistantMessage } from './assistant-message'
import { AssistantUsageGauge } from './assistant-usage-gauge'

/** Same limit as ASSISTANT_MESSAGE_MAX_LENGTH in the API contract. */
const MESSAGE_MAX_LENGTH = 4000
/** One example per ability: answer, act, navigate. Sent as is on click, so they must work for any user. */
const EXAMPLE_KEYS = ['birthdays', 'add-member', 'family-tree'] as const
/** Same breakpoint as `lg:`: below it, the panel covers the page. */
const SIDE_PANEL_MEDIA_QUERY = '(min-width: 64rem)'
const NO_ACTIONS: AssistantConversationSchema['actions'] = []
/** Errors of the personal key, fixed in Settings */
const PERSONAL_KEY_ERRORS = new Set<AssistantChatError>(['personal_key_refused', 'personal_key_no_credit'])

interface AssistantPanelProps {
  status: AssistantStatusSchema
  chat: {
    pending: PendingExchange | null
    isStreaming: boolean
    error: AssistantChatError | null
    failedText: string | null
    send: (text: string) => Promise<boolean>
    confirm: (actionId: string) => Promise<boolean>
    reset: () => void
  }
  onClose: () => void
}

export function AssistantPanel({ status, chat, onClose }: AssistantPanelProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'assistant' })
  const titleId = useId()
  const inputId = useId()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const { data: conversation, isPending: isConversationPending, isError: isConversationError } = useAssistantConversation(true)
  const { mutate: deleteConversation, isPending: isDeleting } = useDeleteAssistantConversation()
  const cancelAction = useCancelAssistantAction()

  const messages = conversation?.messages ?? []
  const actions = conversation?.actions ?? NO_ACTIONS
  const canSend = status.status === 'available'
  const hasMessages = messages.length > 0 || actions.length > 0 || chat.pending !== null
  // The card received during the running answer replaces the stored one (its final state after a confirmation)
  const streamedAction = chat.pending?.action ?? null
  const isStreamedActionNew = streamedAction !== null && !actions.some(({ id }) => id === streamedAction.id)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const log = logRef.current
    if (log) {
      log.scrollTop = log.scrollHeight
    }
  }, [conversation, chat.pending?.answer, chat.pending?.question, chat.pending?.action, chat.error])

  const handleSend = (text: string) => {
    if (!canSend || chat.isStreaming || !text.trim()) {
      return
    }
    setDraft('')
    chat.send(text).then((isSent) => {
      // A failed message comes back to the input, so that it can be edited or sent again
      if (!isSent) {
        setDraft(current => current || text)
      }
    })
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      handleSend(draft)
    }
  }

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && !isConfirmOpen) {
      event.stopPropagation()
      onClose()
    }
  }

  const handleConfirm = (actionId: string) => {
    if (!chat.isStreaming) {
      chat.confirm(actionId)
    }
  }

  const handleNavigate = () => {
    if (!window.matchMedia(SIDE_PANEL_MEDIA_QUERY).matches) {
      onClose()
    }
  }

  const renderAction = (stored: AssistantActionSchema) => {
    const action = streamedAction?.id === stored.id ? streamedAction : stored
    const isCancelFailed = cancelAction.isError && cancelAction.variables === action.id
    return (
      <AssistantActionCard
        key={action.id}
        action={action}
        isConfirming={chat.pending?.confirmingActionId === action.id && streamedAction?.id !== action.id}
        isDisabled={chat.isStreaming || cancelAction.isPending}
        errorMessage={isCancelFailed ? t('action.cancel-error') : null}
        onConfirm={() => handleConfirm(action.id)}
        onCancel={() => cancelAction.mutate(action.id)}
        onNavigate={handleNavigate}
      />
    )
  }

  const handleNewConversation = () => {
    deleteConversation(undefined, {
      onSuccess: () => {
        chat.reset()
        setDraft('')
        setIsConfirmOpen(false)
        inputRef.current?.focus()
      },
    })
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={handlePanelKeyDown}
      className="fixed inset-0 z-50 flex flex-col bg-background lg:inset-auto lg:top-[var(--header-height)] lg:right-0 lg:bottom-0 lg:w-[26rem] lg:border-l lg:shadow-xl"
    >
      <header className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <h2 id={titleId} className="font-semibold">
          <span aria-hidden="true">✨ </span>
          {t('title')}
        </h2>
        <div className="flex items-center gap-1">
          {hasMessages && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsConfirmOpen(true)}
              disabled={chat.isStreaming || isDeleting}
            >
              <SquarePen />
              <span>{t('new-conversation')}</span>
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={t('close')}>
            <X />
          </Button>
        </div>
      </header>

      <AssistantUsageGauge usagePercent={status.usagePercent} hasPersonalKey={status.keySource === 'personal'} />

      <div ref={logRef} className="flex-1 overflow-y-auto px-4 py-3">
        {isConversationError && <p className="text-sm text-destructive-foreground">{t('conversation-error')}</p>}
        {!isConversationPending && !hasMessages && !isConversationError && (
          <div className="space-y-4">
            <p className="text-sm font-medium">{t('empty-title')}</p>
            {canSend && (
              <ul className="flex flex-col gap-2">
                {EXAMPLE_KEYS.map(key => (
                  <li key={key}>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-auto w-full justify-start whitespace-normal text-left"
                      onClick={() => handleSend(t(`examples.${key}`))}
                    >
                      {t(`examples.${key}`)}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">{t('privacy-notice')}</p>
          </div>
        )}
        <ol role="log" aria-label={t('conversation')} aria-busy={chat.isStreaming} className="flex flex-col gap-3">
          {actions.filter(({ afterMessageId }) => afterMessageId === null).map(renderAction)}
          {messages.map(message => (
            <Fragment key={message.id}>
              <AssistantMessage role={message.role} text={message.text} />
              {actions.filter(({ afterMessageId }) => afterMessageId === message.id).map(renderAction)}
            </Fragment>
          ))}
          {chat.pending && (
            <>
              {chat.pending.question !== null && <AssistantMessage role="user" text={chat.pending.question} />}
              {(chat.pending.answer || !isStreamedActionNew) && <AssistantMessage role="assistant" text={chat.pending.answer} isStreaming />}
              {isStreamedActionNew && renderAction(streamedAction)}
            </>
          )}
        </ol>
      </div>

      <footer className="border-t px-4 py-3">
        {chat.error && !chat.isStreaming && (
          <div role="alert" className="mb-2 flex items-start justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
            <span>
              {t(`errors.${chat.error}`)}
              {PERSONAL_KEY_ERRORS.has(chat.error) && (
                <>
                  {' '}
                  <Link to={`/settings#${ASSISTANT_SETTINGS_ANCHOR}`} onClick={handleNavigate} className="font-medium underline underline-offset-4">
                    {t('open-settings')}
                  </Link>
                </>
              )}
            </span>
            {canSend && chat.failedText && (
              <Button type="button" variant="outline" size="sm" onClick={() => handleSend(chat.failedText ?? '')}>
                <RotateCcw />
                <span>{t('retry')}</span>
              </Button>
            )}
          </div>
        )}
        {status.status === 'demo' && <p className="text-sm text-muted-foreground">{t('demo')}</p>}
        {status.status === 'limit_reached' && (
          <p className="text-sm text-muted-foreground">{t('limit-reached', { date: formatDate(new Date(status.resetAt), i18n.language) })}</p>
        )}
        {canSend && (
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              handleSend(draft)
            }}
          >
            <label htmlFor={inputId} className="sr-only">{t('input-label')}</label>
            <Textarea
              id={inputId}
              ref={inputRef}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t('input-placeholder')}
              maxLength={MESSAGE_MAX_LENGTH}
              rows={1}
              className="max-h-40 min-h-10 resize-none"
            />
            <Button type="submit" size="icon" disabled={chat.isStreaming || !draft.trim()} aria-label={t('send')}>
              <SendHorizontal />
            </Button>
          </form>
        )}
      </footer>

      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('new-conversation-confirm.title')}</DialogTitle>
            <DialogDescription>{t('new-conversation-confirm.description')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">{t('new-conversation-confirm.cancel')}</Button>
            </DialogClose>
            <Button type="button" variant="destructive" onClick={handleNewConversation} disabled={isDeleting}>
              {t('new-conversation-confirm.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
