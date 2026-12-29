import type { Language } from '../lib/languages'
import { contactUrl, installationGuideUrl, repositoryUrl } from '../lib/urls'
import { texts } from '../locales'
import { ButtonLink } from './button-link'

export function Footer({ language }: { language: Language }) {
  const { header, footer, links } = texts[language]

  return (
    <footer className="border-t border-[#393b37]">
      <div className="page-width flex flex-wrap items-center justify-between gap-6 pt-12 pb-16">
        <p className="text-[26px] font-bold">{footer.question}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={installationGuideUrl} newTabText={links.newTab}>{footer.install}</ButtonLink>
          <ButtonLink href={contactUrl} variant="outline">{header.contact}</ButtonLink>
          <ButtonLink href={repositoryUrl} variant="outline" newTabText={links.newTab}>{footer.seeCode}</ButtonLink>
        </div>
      </div>
    </footer>
  )
}
