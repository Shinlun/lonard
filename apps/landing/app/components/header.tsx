import type { Language } from '../lib/languages'
import { cn } from '@lonestone/ui/lib/utils'
import { languages } from '../lib/languages'
import { contactUrl } from '../lib/urls'
import { texts } from '../locales'

const languageNames: Record<Language, string> = {
  fr: 'Français',
  en: 'English',
  ko: '한국어',
}

export function Header({ language }: { language: Language }) {
  const { header } = texts[language]

  return (
    <header className="sticky top-0 z-10 border-b border-[#393b37] bg-background">
      <div className="page-width flex h-(--landing-header-height) items-center gap-x-2 sm:gap-x-6">
        <a
          href={`/${language}`}
          aria-label={header.home}
          className="mr-auto text-[28px] leading-[44px] font-bold tracking-[-0.03em] text-primary sm:text-[32px] sm:leading-[44px]"
        >
          lonard
        </a>
        <nav aria-label={header.sections} className="hidden md:block">
          <ul className="flex gap-5 lg:gap-6">
            {(['features', 'installation'] as const).map(section => (
              <li key={section}>
                <a href={`#${section}`} className="block text-base leading-[44px] hover:text-primary lg:text-[19px]">
                  {header[section]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {/* Plain links: each language is its own static page, with its own `lang` and metadata */}
        <nav aria-label={header.languages}>
          <ul className="flex">
            {languages.map(item => (
              <li key={item}>
                <a
                  href={`/${item}`}
                  hrefLang={item}
                  lang={item}
                  aria-label={`${item.toUpperCase()} ${languageNames[item]}`}
                  aria-current={item === language ? 'page' : undefined}
                  className={cn(
                    'block px-2 text-base leading-[44px] uppercase hover:text-foreground',
                    item === language ? 'font-bold text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {item}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a href={contactUrl} className="text-base leading-[44px] hover:text-primary sm:text-[19px]">{header.contact}</a>
      </div>
    </header>
  )
}
