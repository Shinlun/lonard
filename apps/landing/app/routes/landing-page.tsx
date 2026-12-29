import type { MetaFunction } from 'react-router'
import { useLocation } from 'react-router'
import { AssistantSection } from '../components/assistant-section'
import { ButtonLink } from '../components/button-link'
import { FeatureSection } from '../components/feature-section'
import { Footer } from '../components/footer'
import { Header } from '../components/header'
import { InstallationSection } from '../components/installation-section'
import { Screenshot } from '../components/screenshot'
import { SectionText } from '../components/section-text'
import { getLanguageFromPath } from '../lib/languages'
import { getPageMetadata } from '../lib/metadata'
import { texts } from '../locales'

export const meta: MetaFunction = ({ location }) => getPageMetadata(getLanguageFromPath(location.pathname))

const featuresClassName = 'page-width flex flex-col gap-[clamp(80px,9vw,128px)] py-[clamp(80px,9vw,128px)]'

export default function LandingPage() {
  const language = getLanguageFromPath(useLocation().pathname)
  const { hero, features, privacy } = texts[language]

  return (
    <>
      <Header language={language} />
      <main>
        <div className="page-width">
          <div className="flex flex-col gap-8 pt-[clamp(48px,8vw,104px)] pb-[clamp(40px,5vw,72px)]">
            <h1 className="text-[clamp(42px,7vw,100px)] leading-[0.98] font-bold tracking-[-0.035em] text-balance [&:lang(ko)]:leading-[1.1]">
              {hero.title}
            </h1>
            <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6">
              <p className="max-w-[34em] text-[21px] text-muted-foreground">{hero.description}</p>
              <ButtonLink href="#features">{hero.seeFeatures}</ButtonLink>
            </div>
          </div>
          <Screenshot screen="home" language={language} description={hero.image} isPriority />
        </div>

        <div id="features" className={featuresClassName}>
          <FeatureSection
            screen="timeline"
            language={language}
            phoneOverlay={{ screen: 'post', description: features.timeline.phoneImage }}
          />
          <FeatureSection screen="calendar" language={language} isScreenshotFirst />
          <FeatureSection screen="member" language={language} />
          <FeatureSection screen="genealogy" language={language} isScreenshotFirst />
        </div>

        <AssistantSection language={language} />

        <div className={featuresClassName}>
          <FeatureSection screen="notifications" language={language} />
          <FeatureSection
            screen="settings"
            language={language}
            isScreenshotFirst
            phoneOverlay={{ screen: 'settings', description: features.settings.phoneImage }}
          />
        </div>

        <div className="border-t border-[#393b37]">
          <div className="page-width flex flex-col gap-[clamp(80px,9vw,128px)] py-[clamp(80px,9vw,128px)]">
            <section><SectionText {...privacy} /></section>
            <InstallationSection language={language} />
          </div>
        </div>
      </main>
      <Footer language={language} />
    </>
  )
}
