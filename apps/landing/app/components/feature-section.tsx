import type { Language } from '../lib/languages'
import type { Screen } from '../lib/screenshots'
import { cn } from '@lonestone/ui/lib/utils'
import { texts } from '../locales'
import { PhoneOverlay, Screenshot } from './screenshot'
import { SectionText } from './section-text'

interface FeatureSectionProps {
  screen: Exclude<Screen, 'home' | 'post' | 'assistant'>
  language: Language
  /** On a wide screen only: the text always comes first on a phone */
  isScreenshotFirst?: boolean
  /** Phone screenshot over a corner of the main one, from the `sm` breakpoint */
  phoneOverlay?: { screen: Screen, description: string }
}

export function FeatureSection({ screen, language, isScreenshotFirst = false, phoneOverlay }: FeatureSectionProps) {
  const { image, title, description, points } = texts[language].features[screen]

  return (
    <section
      className={cn(
        'grid items-center gap-x-20 gap-y-9',
        isScreenshotFirst ? 'lg:grid-cols-[29fr_25fr]' : 'lg:grid-cols-[25fr_29fr]',
      )}
    >
      <SectionText title={title} description={description} points={points} />
      <div className={cn('relative', isScreenshotFirst && 'lg:order-first')}>
        <Screenshot screen={screen} language={language} description={image} />
        {phoneOverlay && <PhoneOverlay {...phoneOverlay} language={language} />}
      </div>
    </section>
  )
}
