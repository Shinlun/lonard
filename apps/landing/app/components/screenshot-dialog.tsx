import type { Language } from '../lib/languages'
import type { Screen, ScreenshotSize } from '../lib/screenshots'
import { useEffect, useRef, useState } from 'react'
import { getScreenshot } from '../lib/screenshots'
import { texts } from '../locales'

interface ScreenshotDialogProps {
  screen: Screen
  language: Language
  /** From the `sm` breakpoint. Below, it is always the phone size. */
  size: ScreenshotSize
  description: string
  onClose: () => void
}

/**
 * Full version of a screenshot, over the whole window. Render it only when it is open, so that its
 * image is not downloaded before.
 */
export function ScreenshotDialog({ screen, language, size, description, onClose }: ScreenshotDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Not a <picture>: Safari would download both sizes, because React sets `src` before inserting the image
  const [image] = useState(() => {
    const isNarrow = window.matchMedia('(width < 40rem)').matches
    return getScreenshot(screen, language, isNarrow ? 'phone' : size, 'full')
  })
  const { enlarged, close } = texts[language].screenshots

  useEffect(() => {
    // The browser keeps the focus inside, closes with Escape, and puts the dialog above everything
    dialogRef.current?.showModal()
  }, [])

  const handleClick = (event: React.MouseEvent) => {
    // The dialog fills the window: everything but the image closes it, the button included
    if (!(event.target instanceof HTMLImageElement)) {
      dialogRef.current?.close()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={enlarged}
      onClose={onClose}
      onClick={handleClick}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-black/85 text-foreground backdrop:bg-transparent"
    >
      <div className="flex min-h-full items-center justify-center px-2 pt-16 pb-4 sm:px-4">
        {/* As large as the window allows. A phone image stays readable in a low window: it scrolls. */}
        <img
          src={image.src}
          width={image.width}
          height={image.height}
          alt={description}
          style={{ '--ratio': image.width / image.height } as React.CSSProperties}
          className="h-auto w-full rounded-[14px] bg-[#2a2b28] sm:w-[max(20rem,calc((100dvh-5rem)*var(--ratio)))] sm:max-w-full"
        />
      </div>
      <button
        type="button"
        className="fixed top-2.5 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full border border-[#6b6f68] bg-background hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <span className="sr-only">{close}</span>
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </dialog>
  )
}
