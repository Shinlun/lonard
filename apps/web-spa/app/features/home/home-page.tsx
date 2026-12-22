import { House } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import { useTour } from '@/features/onboarding/hooks/use-tour'
import { getHomeTourSteps, LG_BREAKPOINT } from '@/features/onboarding/utils/tours'
import MembersStats from './components/members-stats/members-stats'
import News from './components/news/news'
import UpcomingEvents from './components/upcoming-events/upcoming-events'

export default function HomePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'home-page' })

  // The sidebar is hidden below `lg`: the tour then points at the menu button instead.
  const isDesktop = typeof window === 'undefined' || window.innerWidth >= LG_BREAKPOINT
  useTour('home', getHomeTourSteps(isDesktop))

  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <House />
        {t('title')}
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 max-w-336 m-auto">
        <UpcomingEvents className="col-span-1" />
        <MembersStats className="col-span-1" />
        <News className="col-span-1" />
      </div>
    </div>
  )
}
