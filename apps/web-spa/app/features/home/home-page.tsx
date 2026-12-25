import { House } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import { useAssistantStatus } from '@/features/assistant/utils/assistant-queries'
import { useTour } from '@/features/onboarding/hooks/use-tour'
import { getHomeTourSteps, LG_BREAKPOINT } from '@/features/onboarding/utils/tours'
import { authClient } from '@/lib/auth-client'
import MembersStats from './components/members-stats/members-stats'
import News from './components/news/news'
import UpcomingEvents from './components/upcoming-events/upcoming-events'

export default function HomePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'home-page' })

  // The sidebar is hidden below `lg`: the tour then points at the menu button instead.
  const isDesktop = typeof window === 'undefined' || window.innerWidth >= LG_BREAKPOINT
  // The assistant button only renders once its status is loaded. Wait for the request to settle, even
  // on an error: `isFetched` stays true during a later refetch, which would otherwise restart the tour.
  const { data: sessionData } = authClient.useSession()
  const { isFetched: isAssistantStatusSettled } = useAssistantStatus(Boolean(sessionData?.user))
  useTour('home', getHomeTourSteps(isDesktop), { isReady: isAssistantStatusSettled })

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
