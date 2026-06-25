import { Calendar } from '@lonestone/ui/icons'
import { useMemo } from 'react'
import { Link } from 'react-router'
import TimelineItemCard from './timeline-item-card'

// eslint-disable-next-line ts/no-explicit-any
export default function EventCard({ event }: { event: any }) { // TODO: Add event type
  const description = useMemo(() => `${event.description.slice(0, 100)}${event.description.length > 100 ? '...' : ''}`, [event.description])

  return (
    <TimelineItemCard date={new Date(event.startDate)} className="xl:items-center">
      <div className="p-4 flex items-center gap-2">
        <Calendar className="size-6 text-primary p-1 rounded-full bg-primary/10" />

        <div className="flex flex-row items-center gap-2">

          <h3 className="hover:text-primary whitespace-nowrap">
            <Link to={`/events/${event.id}`}>
              {event.title}
            </Link>
          </h3>

          <p className="text-sm text-muted-foreground overflow-hidden text-ellipsis">{description}</p>
        </div>
      </div>
    </TimelineItemCard>
  )
}
