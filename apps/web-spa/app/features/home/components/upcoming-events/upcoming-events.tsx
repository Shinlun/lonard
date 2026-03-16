import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Card, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInDays, isBefore } from 'date-fns'
import { useGetEvents } from '@/queries/events'

interface UpcomingEventsProps extends CardProps {}

const today = new Date()
today.setHours(0, 0, 0, 0)

export default function UpcomingEvents({ className, ...props }: UpcomingEventsProps) {
  const { data: events, isLoading: isLoadingUpcomingEvents } = useGetEvents(today)

  const upcomingBirthdays = events?.filter((event) => {
    if (event.type !== 'BIRTHDAY') {
      return false
    }

    const date = new Date(event.startDate)
    date.setFullYear(today.getFullYear())

    if (isBefore(date, today)) {
      return false
    }

    return differenceInDays(date, today) <= 14
  })

  const upcomingEvents = events?.filter(event =>
    event.type === 'EVENT'
    && differenceInDays(new Date(event.startDate), today) <= 14,
  )

  return (
    <>
      {isLoadingUpcomingEvents && <>Loading...</>}
      <Card className={cn('flex', className)} {...props}>
        <CardHeader>
          <CardTitle>Les prochains...</CardTitle>
        </CardHeader>
      </Card>
    </>
  )
}
