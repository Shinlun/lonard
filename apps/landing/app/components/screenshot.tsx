import type { Language } from '../lib/languages'
import type { Screen, ScreenshotSize } from '../lib/screenshots'
import { cn } from '@lonestone/ui/lib/utils'
import { useRef, useState } from 'react'
import { getScreenshot } from '../lib/screenshots'
import { texts } from '../locales'
import { ScreenshotDialog } from './screenshot-dialog'

interface ScreenshotProps {
  screen: Screen
  language: Language
  description: string
  /** For the image at the top of the page, which must not wait */
  isPriority?: boolean
  className?: string
}

export function Screenshot({ screen, language, description, isPriority = false, className }: ScreenshotProps) {
  const desktop = getScreenshot(screen, language, 'desktop')
  const phone = getScreenshot(screen, language, 'phone')

  return (
    <EnlargeButton
      screen={screen}
      language={language}
      size="desktop"
      description={description}
      className={cn('relative mx-auto block w-full max-w-[390px] sm:max-w-none', className)}
    >
      <picture>
        {/* Below the `sm` breakpoint of Tailwind */}
        <source media="(width < 40rem)" srcSet={phone.src} width={phone.width} height={phone.height} />
        {/* `loading` comes before `src`: some browsers start the download as soon as they read `src` */}
        <img
          loading={isPriority ? 'eager' : 'lazy'}
          fetchPriority={isPriority ? 'high' : undefined}
          src={desktop.src}
          width={desktop.width}
          height={desktop.height}
          alt={description}
          className="h-auto w-full"
        />
      </picture>
    </EnlargeButton>
  )
}

/**
 * Phone screenshot over the bottom right corner of the main one. It goes past its edges, to leave
 * the menu of the settings visible. Below `sm` it is hidden, and `loading="lazy"` avoids its download.
 */
export function PhoneOverlay({ screen, language, description }: Pick<ScreenshotProps, 'screen' | 'language' | 'description'>) {
  const { src, width, height } = getScreenshot(screen, language, 'phone')

  return (
    <EnlargeButton
      screen={screen}
      language={language}
      size="phone"
      description={description}
      className="absolute -right-3 bottom-[-8%] hidden w-[26%] shadow-[0_12px_40px_rgb(0_0_0/0.6)] sm:block"
    >
      <img loading="lazy" src={src} width={width} height={height} alt={description} className="h-auto w-full" />
    </EnlargeButton>
  )
}

interface EnlargeButtonProps extends Pick<ScreenshotProps, 'screen' | 'language' | 'description' | 'className'> {
  /** Size of the full version from the `sm` breakpoint. Below, it is always the phone one. */
  size: ScreenshotSize
  children: React.ReactNode
}

/** Image that opens its full version in a dialog. */
function EnlargeButton({ screen, language, size, description, className, children }: EnlargeButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleClose = () => {
    setIsOpen(false)
    // Safari does not focus a button on click, so the browser cannot always give the focus back
    buttonRef.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className={cn(
          'group cursor-zoom-in overflow-hidden rounded-[14px] border border-[#393b37]',
          'motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:scale-[1.015]',
          // The color of the text, because the section of the assistant has the color of the other outlines
          'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current focus-visible:outline-solid',
          className,
        )}
      >
        {children}
        <span className="sr-only">{` ${texts[language].screenshots.enlarge}`}</span>
        <span
          aria-hidden
          className="absolute top-3 right-3 hidden size-10 items-center justify-center rounded-full bg-black/75 text-white group-hover:flex"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
            <path d="M15 4h5v5M20 4l-6 6M9 20H4v-5M4 20l6-6" />
          </svg>
        </span>
      </button>
      {isOpen && (
        <ScreenshotDialog screen={screen} language={language} size={size} description={description} onClose={handleClose} />
      )}
    </>
  )
}
