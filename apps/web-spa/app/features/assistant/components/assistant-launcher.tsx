import { cn } from '@lonestone/ui/lib/utils'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssistantChat } from '../hooks/use-assistant-chat'
import { useAssistantStatus } from '../utils/assistant-queries'
import { AssistantPanel } from './assistant-panel'

/**
 * The ✨ button and the chat panel. Mounted in the main layout, outside the `Outlet`, so that the
 * panel and a running answer survive navigation. Hidden during a guided tour (driver.js puts
 * `driver-active` on the body) and when the assistant is disabled.
 */
export function AssistantLauncher({ isEnabled }: { isEnabled: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant' })
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const chat = useAssistantChat()
  const { data: status } = useAssistantStatus(isEnabled)

  if (!status || status.status === 'disabled') {
    return null
  }

  const handleClose = () => {
    setIsOpen(false)
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  return (
    <div className="[body.driver-active_&]:hidden">
      {isOpen
        ? <AssistantPanel status={status} chat={chat} onClose={handleClose} />
        : (
            <button
              ref={buttonRef}
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label={t('open')}
              aria-haspopup="dialog"
              className={cn(
                'group fixed right-4 bottom-4 z-40 flex h-12 min-w-12 items-center justify-center rounded-full bg-primary px-3 text-primary-foreground shadow-lg',
                'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              )}
            >
              <span aria-hidden="true" className="text-lg leading-none">✨</span>
              <span
                aria-hidden="true"
                className={cn(
                  'max-w-0 overflow-hidden whitespace-nowrap text-sm font-medium opacity-0',
                  'transition-[max-width,opacity,margin] duration-300 motion-reduce:transition-none',
                  'pointer-fine:group-hover:ml-2 pointer-fine:group-hover:max-w-56 pointer-fine:group-hover:opacity-100',
                  'pointer-fine:group-focus-visible:ml-2 pointer-fine:group-focus-visible:max-w-56 pointer-fine:group-focus-visible:opacity-100',
                )}
              >
                {t('open')}
              </span>
            </button>
          )}
    </div>
  )
}
