import type { Language } from '../lib/languages'
import type { Screen } from '../lib/screenshots'
import { cn } from '@lonestone/ui/lib/utils'
import { getScreenshot } from '../lib/screenshots'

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
        className={cn('mx-auto h-auto w-full max-w-[390px] rounded-[14px] border border-[#393b37] sm:max-w-none', className)}
      />
    </picture>
  )
}
