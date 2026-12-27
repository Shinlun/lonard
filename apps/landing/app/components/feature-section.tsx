import type { Language } from '../lib/languages'
import type { Screen } from '../lib/screenshots'
import { cn } from '@lonestone/ui/lib/utils'
import { texts } from '../locales'
import { Screenshot } from './screenshot'
import { SectionText } from './section-text'

interface FeatureSectionProps {
  screen: Exclude<Screen, 'home' | 'assistant'>
  language: Language
  /** On a wide screen only: the text always comes first on a phone */
  isScreenshotFirst?: boolean
}

export function FeatureSection({ screen, language, isScreenshotFirst = false }: FeatureSectionProps) {
  const { image, ...text } = texts[language].features[screen]

  return (
    <section
      className={cn(
        'grid items-center gap-x-20 gap-y-9',
        isScreenshotFirst ? 'lg:grid-cols-[29fr_25fr]' : 'lg:grid-cols-[25fr_29fr]',
      )}
    >
      <SectionText {...text} />
      <div className={cn(isScreenshotFirst && 'lg:order-first')}>
        <Screenshot screen={screen} language={language} description={image} />
      </div>
    </section>
  )
}
