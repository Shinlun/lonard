import type { MetaFunction } from 'react-router'
import { useLocation } from 'react-router'
import { Header } from '../components/header'
import { getLanguageFromPath } from '../lib/languages'
import { getPageMetadata } from '../lib/metadata'
import { texts } from '../locales'

export const meta: MetaFunction = ({ location }) => getPageMetadata(getLanguageFromPath(location.pathname))

export default function LandingPage() {
  const language = getLanguageFromPath(useLocation().pathname)
  const { hero } = texts[language]

  return (
    <div className="mx-auto max-w-[1288px] px-6">
      <Header language={language} />
      <main className="flex flex-col gap-8 pt-[clamp(48px,8vw,104px)] pb-[clamp(40px,5vw,72px)]">
        <h1 className="text-[clamp(42px,7vw,100px)] leading-[0.98] font-bold tracking-[-0.035em] text-balance [&:lang(ko)]:leading-[1.1]">
          {hero.title}
        </h1>
        <p className="max-w-[34em] text-[21px] text-muted-foreground">{hero.description}</p>
      </main>
    </div>
  )
}
