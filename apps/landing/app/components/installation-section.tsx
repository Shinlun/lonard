import type { Language } from '../lib/languages'
import { contactUrl, installationGuideUrl } from '../lib/urls'
import { texts } from '../locales'
import { ButtonLink } from './button-link'
import { SectionPoints, SectionTitle } from './section-text'

export function InstallationSection({ language }: { language: Language }) {
  const { installation, links } = texts[language]
  const { title, description, selfHosted, hosted } = installation
  const choices = [
    { ...selfHosted, href: installationGuideUrl, newTabText: links.newTab },
    { ...hosted, href: contactUrl, newTabText: undefined },
  ]

  return (
    <section id="installation" className="flex flex-col gap-12">
      <div className="flex flex-col gap-[18px]">
        <SectionTitle>{title}</SectionTitle>
        <p className="max-w-[32em]">{description}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {choices.map(choice => (
          <div key={choice.href} className="flex flex-col items-start gap-5 rounded-[10px] border border-[#393b37] p-6 sm:p-10">
            <div className="flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h3 className="text-[26px] leading-tight font-bold">{choice.title}</h3>
              <p className="font-bold text-primary">{choice.price}</p>
            </div>
            <p>{choice.description}</p>
            <SectionPoints points={choice.points} className="mb-3 text-muted-foreground" />
            <ButtonLink href={choice.href} newTabText={choice.newTabText} className="mt-auto whitespace-normal text-center">
              {choice.link}
            </ButtonLink>
          </div>
        ))}
      </div>
    </section>
  )
}
