import { House } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import MembersStats from './components/members-stats/members-stats'
import UpcomingEvents from './components/upcoming-events/upcoming-events'

export default function HomePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'home-page' })

  return (
    <div>
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <House />
        {t('title')}
      </h2>

      <div className="flex gap-4 flex-col lg:flex-row">
        <MembersStats />
        <UpcomingEvents />
      </div>
    </div>
  )
}
