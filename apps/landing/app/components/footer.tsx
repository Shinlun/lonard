import type { Language } from '../lib/languages'
import { loginUrl, repositoryUrl } from '../lib/urls'
import { texts } from '../locales'
import { ButtonLink } from './button-link'

export function Footer({ language }: { language: Language }) {
  const { header, footer } = texts[language]

  return (
    <footer className="border-t border-[#393b37]">
      <div className="page-width flex flex-wrap items-center justify-between gap-6 pt-12 pb-16">
        <p className="text-[26px] font-bold">{footer.question}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={loginUrl}>{header.signIn}</ButtonLink>
          <ButtonLink href={repositoryUrl} variant="outline">{footer.seeCode}</ButtonLink>
        </div>
      </div>
    </footer>
  )
}
