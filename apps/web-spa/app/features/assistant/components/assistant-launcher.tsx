import type { AssistantDestination } from '../utils/assistant-destination'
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
import { Sparkles } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { hasUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useAssistantChat } from '../hooks/use-assistant-chat'
import { getDestinationPath } from '../utils/assistant-destination'
import { useAssistantStatus } from '../utils/assistant-queries'
import { AssistantPanel } from './assistant-panel'

/**
 * The sparkle button and the chat panel. Mounted in the main layout, outside the `Outlet`, so that the
 * panel and a running answer survive navigation. Hidden during a guided tour (driver.js puts
 * `driver-active` on the body) and when the assistant is disabled.
 *
 * Pages the assistant opens: on mobile, where the panel covers the screen, it closes so that the
 * page is visible; on desktop, it stays open. A page with unsaved changes is only left once the
 * user agrees.
 *
 * The button background is the theme main color darkened with 30% black (all the main colors are
 * light, and `--primary-foreground` is dark in dark mode), so that its white icon and text keep a
 * contrast of at least 5:1 whatever the main color and the mode.
 */
export function AssistantLauncher({ isEnabled }: { isEnabled: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'assistant' })
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const [pendingPath, setPendingPath] = useState<string | null>(null)

  const openPath = (path: string) => {
    setPendingPath(null)
    navigate(path)
    // Same breakpoint as the panel (`lg`), below which it covers the page
    if (!window.matchMedia('(min-width: 64rem)').matches) {
      setIsOpen(false)
    }
  }

  const handleNavigate = (destination: AssistantDestination) => {
    const path = getDestinationPath(destination)
    if (!path) {
      return
    }
    if (hasUnsavedChanges()) {
      setPendingPath(path)
      return
    }
    openPath(path)
  }

  const chat = useAssistantChat({ onNavigate: handleNavigate })
  const { data: status } = useAssistantStatus(isEnabled)
  const keyIdentity = status ? `${status.keySource}:${status.keyLastFour ?? ''}` : null
  const { reset } = chat

  // A key change (in Settings) starts a new conversation: the error of the old key goes with it
  useEffect(() => {
    if (keyIdentity !== null) {
      reset()
    }
  }, [keyIdentity, reset])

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
                'group fixed right-4 bottom-4 z-40 flex h-12 min-w-12 items-center justify-center rounded-full bg-[color-mix(in_oklch,var(--primary)_70%,black)] px-3 text-white shadow-lg',
                'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              )}
            >
              <Sparkles aria-hidden="true" className="size-5 shrink-0" />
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

      <Dialog open={pendingPath !== null} onOpenChange={isDialogOpen => !isDialogOpen && setPendingPath(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('leave-page.title')}</DialogTitle>
            <DialogDescription>{t('leave-page.description')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">{t('leave-page.stay')}</Button>
            </DialogClose>
            <Button type="button" variant="destructive" onClick={() => pendingPath && openPath(pendingPath)}>
              {t('leave-page.leave')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
