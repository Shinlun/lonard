import ChatMarkdown from '@lonestone/ui/components/layout/ChatMarkdown'
import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'

export function AssistantMessage({ role, text, isStreaming = false }: { role: 'user' | 'assistant', text: string, isStreaming?: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant' })

  if (role === 'user') {
    return (
      <li className="flex justify-end">
        <div className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground whitespace-pre-wrap break-words">
          <span className="sr-only">{t('you')}</span>
          {text}
        </div>
      </li>
    )
  }

  return (
    <li className="flex justify-start">
      <div className={cn('max-w-[95%] rounded-lg bg-muted px-3 py-2 text-sm text-foreground')}>
        <span className="sr-only">{t('title')}</span>
        {text
          ? <ChatMarkdown markdown={text} />
          : null}
        {isStreaming && (
          <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground" role="status">
            <span className="inline-flex gap-0.5" aria-hidden="true">
              <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
              <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse [animation-delay:150ms]" />
              <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse [animation-delay:300ms]" />
            </span>
            {!text && t('searching')}
          </span>
        )}
      </div>
    </li>
  )
}
