import type { Language } from '../lib/languages'
import { texts } from '../locales'
import { Screenshot } from './screenshot'
import { SectionPoints, SectionTitle } from './section-text'

export function AssistantSection({ language }: { language: Language }) {
  const { title, description, points, note, image } = texts[language].features.assistant

  return (
    <section id="assistant" className="bg-primary text-primary-foreground">
      <div className="page-width grid items-center gap-x-[88px] gap-y-12 py-[clamp(64px,8vw,112px)] lg:grid-cols-[1fr_480px]">
        <div className="flex flex-col gap-5">
          <SectionTitle className="text-[clamp(40px,5.6vw,80px)] leading-none tracking-[-0.035em]">{title}</SectionTitle>
          <p className="max-w-[28em] text-[21px]">{description}</p>
          <SectionPoints points={points} />
          <p className="max-w-[34em] text-base">{note}</p>
        </div>
        <Screenshot
          screen="assistant"
          language={language}
          description={image}
          className="border-[#dfe3df] sm:max-w-[480px]"
        />
      </div>
    </section>
  )
}
