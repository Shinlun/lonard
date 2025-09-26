import { useTranslation } from 'react-i18next'
import { Fragment } from 'react/jsx-runtime'
import EventCard from './components/event-card'
import PostCard from './components/post-card'
import data from './data.json'

export default function TimelinePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'timeline-page' })

  const { items } = data

  const sortedItems = items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t('title')}</h2>

      <div className="flex flex-col gap-8 max-w-336 m-auto relative">
        <div className="absolute left-[9.45rem] top-10 bottom-0 w-px bg-primary/30 hidden xl:block" />
        {sortedItems.map(item => (
          <Fragment key={item.post?.id || item.event?.id}>
            { item.type === 'post' && <PostCard post={item.post} /> }
            { item.type === 'event' && <EventCard event={item.event} /> }
          </Fragment>
        ))}
      </div>
    </div>
  )
}
