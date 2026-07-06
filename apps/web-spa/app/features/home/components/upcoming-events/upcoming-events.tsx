import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@lonestone/ui/components/primitives/tabs'
import { ArrowRight, Cake, Calendar, Lock } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInDays, formatDate, isBefore, isToday, isTomorrow } from 'date-fns'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { eventColors } from '@/hooks/useColors'
import { useGetEvents } from '@/queries/events'
import { formatUpcomingEvent } from '@/utils/date'
import UpcomingEventsSkeleton from './upcoming-events-skeleton'

interface UpcomingEventsProps extends CardProps {}

const UPCOMING_EVENTS_RANGE_DAYS = Number.parseInt(import.meta.env.VITE_UPCOMING_EVENTS_RANGE_DAYS ?? '14')

const today = new Date()
today.setHours(0, 0, 0, 0)

export default function UpcomingEvents({ className, ...props }: UpcomingEventsProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'upcoming-events' })
  const locale = i18n.language

  const { data: events, isLoading: isLoadingUpcomingEvents } = useGetEvents(today)

  const upcomingBirthdays = events?.filter((event) => {
    if (event.type !== 'BIRTHDAY') {
      return false
    }

    const upcomingDate = new Date(event.startDate)
    upcomingDate.setFullYear(today.getFullYear())

    if (isBefore(upcomingDate, today)) {
      return false
    }

    return differenceInDays(upcomingDate, today) <= UPCOMING_EVENTS_RANGE_DAYS
  }).sort((a, b) => {
    const upcomingDateA = new Date(a.startDate)
    const upcomingDateB = new Date(b.startDate)

    upcomingDateA.setFullYear(today.getFullYear())
    upcomingDateB.setFullYear(today.getFullYear())

    return differenceInDays(upcomingDateA, today) - differenceInDays(upcomingDateB, today)
  })

  const upcomingEvents = events?.filter((event) => {
    if (event.type !== 'EVENT') {
      return false
    }

    const date = new Date(event.startDate)
    date.setFullYear(today.getFullYear())

    if (isBefore(date, today)) {
      return false
    }

    return differenceInDays(date, today) <= UPCOMING_EVENTS_RANGE_DAYS
  })

  const formatBirthday = (birthdate: Date) => {
    const date = new Date(birthdate)
    date.setFullYear(today.getFullYear())

    if (isToday(date)) {
      return {
        isToday: true,
        formattedDate: t('today'),
      }
    }

    if (isTomorrow(date)) {
      return {
        isToday: false,
        formattedDate: t('tomorrow'),
      }
    }

    return {
      isToday: false,
      formattedDate: formatUpcomingEvent(new Date(date), locale),
    }
  }

  const formatEventTitle = (title: string) => {
    return title.length > 35 ? `${title.slice(0, 35)}...` : title
  }

  const nbBirthdays = upcomingBirthdays?.length ?? 0
  const nbEvents = upcomingEvents?.length ?? 0

  return (
    <Card {...props} className={cn('relative', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="size-4" />
          {t('title')}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col h-full gap-2">
        {isLoadingUpcomingEvents
          ? <UpcomingEventsSkeleton className="flex-1" />
          : (
              <Tabs
                defaultValue="birthdays"
                className="w-full self-start max-h-[390px] lg:h-[390px] flex flex-col"
              >
                <TabsList className="w-full rounded-none flex justify-start items-center bg-transparent ml-0.5">
                  <TabsTrigger value="birthdays" className="gap-2">
                    <Cake className="size-4 mb-0.5" />
                    {t('birthdays')}
                    {' '}
                    (
                    {nbBirthdays}
                    )
                  </TabsTrigger>
                  <TabsTrigger value="events" className="gap-2">
                    <Calendar className="size-4 mb-0.5" />
                    {t('events')}
                    {' '}
                    (
                    {nbEvents}
                    )
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="birthdays" className="mt-4 flex-1 min-h-0 overflow-y-auto">
                  <div className="flex flex-col gap-6 h-full">

                    {nbBirthdays === 0 && (
                      <div className=" h-full grid place-items-center">
                        <p className="text-sm text-muted-foreground">{t('no-upcoming-birthdays')}</p>
                      </div>
                    )}

                    {nbBirthdays > 0 && (
                      <div className="flex flex-col gap-4">
                        {(upcomingBirthdays || []).map(event => (
                          <Link to={`/members/${event.createdBy.id}`} key={event.id} className="hover:text-primary">
                            <div className="flex items-center gap-2">
                              <Avatar className="size-10 text-foreground">
                                <AvatarImage src={event.createdBy.avatar} />
                                <AvatarFallback>
                                  {event.createdBy.firstName.charAt(0)}
                                  {event.createdBy.lastName.charAt(0)}
                                </AvatarFallback>
                              </Avatar>

                              <div className="flex flex-col">
                                <p className="text-sm">
                                  {event.createdBy.firstName}
                                  {' '}
                                  {event.createdBy.lastName}
                                </p>

                                <p className={cn('text-xs text-muted-foreground', formatBirthday(new Date(event.startDate)).isToday && 'text-primary')}>
                                  {formatBirthday(new Date(event.startDate)).formattedDate}
                                </p>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="events" className="stretch mt-4 flex-1 min-h-0 overflow-y-auto">
                  <div className="flex flex-col gap-6 h-full">

                    {nbEvents === 0 && (
                      <div className=" h-full grid place-items-center">
                        <p className="text-sm text-muted-foreground">{t('no-upcoming-events')}</p>
                      </div>
                    )}

                    {nbEvents > 0 && (
                      <div className="flex flex-col gap-2">
                        {(upcomingEvents || []).map(event => (
                          <Link to={`/calendar?event=${event.id}&date=${formatDate(new Date(event.startDate), 'yyyy-MM-dd')}`} key={event.id} className="hover:text-primary">
                            <div className="flex items-start gap-2">
                              <span
                                className="size-3 rounded-full mt-1"
                                style={{ backgroundColor: event.public ? eventColors.PUBLIC : eventColors.PRIVATE }}
                              />
                              <div className="flex flex-col gap-1">
                                <p className="text-sm flex items-center gap-2">
                                  {`${formatEventTitle(`${event.title}`)}`}
                                  {!event.public ? <Lock className="size-3" /> : null}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatUpcomingEvent(new Date(event.startDate), locale)}
                                </p>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            )}

        <div className="flex justify-end mt-2">
          <Link to="/calendar" className="text-sm hover:text-primary">
            <span className="flex items-center gap-2">
              {t('see-calendar')}
              <ArrowRight className="size-4" />
            </span>
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
