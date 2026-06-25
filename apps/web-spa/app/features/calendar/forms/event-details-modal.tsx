import type { EventSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { AlignLeft, Cake, Calendar, Heart, Lock, User, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { formatDate, formatDateWithTime } from '@/utils/date'

interface EventDetailsModalProps extends DialogProps {
  event: EventSchema
  onOpenChange: (open: boolean) => void
}

function formatDateOnlyWithLocale(date: Date, locale: string): string {
  return formatDate(date, locale)
}

function formatTimeOnly(date: Date, locale: string): string {
  const formatString: string = locale.startsWith('en') ? 'hh:mm a' : 'HH:mm'
  return formatDateWithTime(date, locale, 'short', formatString)
}

function formatDateTime(date: Date, locale: string): string {
  return formatDateWithTime(date, locale, 'short')
}

function isSameCalendarDay(dateA: Date, dateB: Date): boolean {
  return dateA.getFullYear() === dateB.getFullYear()
    && dateA.getMonth() === dateB.getMonth()
    && dateA.getDate() === dateB.getDate()
}

function getMemberName(member: EventSchema['createdBy'] | EventSchema['guests'][number]): string {
  return `${member.firstName} ${member.lastName}`.trim()
}

function getEventDateRangeLabel({
  event,
  locale,
  t,
}: {
  event: EventSchema
  locale: string
  t: (key: string, options?: Record<string, string>) => string
}): string {
  const startDate: Date = new Date(event.startDate)
  const endDate: Date = new Date(event.endDate)
  const isSingleDayEvent: boolean = isSameCalendarDay(startDate, endDate)

  if (event.allDay) {
    if (isSingleDayEvent) {
      return formatDateOnlyWithLocale(startDate, locale)
    }

    return t('from-to-date', {
      from: formatDateOnlyWithLocale(startDate, locale),
      to: formatDateOnlyWithLocale(endDate, locale),
    })
  }

  if (isSingleDayEvent) {
    return t('same-day-range', {
      date: formatDateOnlyWithLocale(startDate, locale),
      from: formatTimeOnly(startDate, locale),
      to: formatTimeOnly(endDate, locale),
    })
  }

  return t('from-to-datetime', {
    from: formatDateTime(startDate, locale),
    to: formatDateTime(endDate, locale),
  })
}

function getGuestsWithAuthor(event: EventSchema): Array<EventSchema['createdBy']> {
  const membersById = new Map<string, EventSchema['createdBy']>()
  membersById.set(event.createdBy.id, event.createdBy)
  event.guests.forEach((guest) => {
    membersById.set(guest.id, guest)
  })

  return Array.from(membersById.values())
}

export default function EventDetailsModal({ event, onOpenChange, ...props }: EventDetailsModalProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'event-details-modal' })
  const dateRangeLabel: string = getEventDateRangeLabel({
    event,
    locale: i18n.language,
    t,
  })
  const guestsWithAuthor: Array<EventSchema['createdBy']> = getGuestsWithAuthor(event)

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex flex-col justify-center gap-2">
            <p className="flex gap-2">
              {event.type === 'BIRTHDAY'
                && (
                  <span className="flex items-center gap-2">
                    <Cake className="size-4 text-orange-300" />
                    {t('birthday')}
                    {' '}
                  </span>
                )}
              {event.type === 'ANNIVERSARY'
                && (
                  <span className="flex items-center gap-2">
                    <Heart className="size-4 text-pink-400 fill-pink-400" />
                    {t('anniversary')}
                    {' '}
                  </span>
                )}
              {event.title}
            </p>
            {!event.public && (
              <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                {t('private-event')}
                <Lock className="size-3 mb-0.5" />
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="inline-flex items-center gap-2 pt-1 text-sm text-foreground">
            <Calendar className="size-4 text-muted-foreground" />
            {dateRangeLabel}
          </p>

          {event.public && event.type !== 'ANNIVERSARY' && (
            <div className="border-t pt-4">
              <div className="flex items-start gap-2">
                {event.type === 'EVENT' && <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                <Link to={`/members/${event.createdBy.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 hover:text-primary">
                    <Avatar className="size-10 text-foreground">
                      <AvatarImage src={event.createdBy.avatar} />
                      <AvatarFallback>
                        {event.createdBy.firstName.charAt(0)}
                        {event.createdBy.lastName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex flex-col">
                      <p className="text-sm font-medium">{getMemberName(event.createdBy)}</p>
                      {event.createdBy.nickname && (
                        <p className="text-sm text-muted-foreground">{event.createdBy.nickname}</p>
                      )}
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          )}

          {event.description
            ? (
                <div className="border-t pt-4">
                  <div className="flex items-start gap-2">
                    <AlignLeft className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="text-sm whitespace-pre-wrap">
                      <MarkdownViewer markdown={event.description} />
                    </div>
                  </div>
                </div>
              )
            : event.post && (
              <div className="border-t pt-4">
                <div className="flex items-start gap-2">
                  <AlignLeft className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <Link to={`/posts/${event.post.id}`} className="text-sm text-primary hover:underline">
                    {t('view-linked-post')}
                  </Link>
                </div>
              </div>
            )}

          {(event.type === 'ANNIVERSARY' || !event.public) && guestsWithAuthor.length > 0 && (
            <div className="border-t pt-4">
              <div className="flex items-start gap-2">
                <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="max-h-64 min-w-0 flex-1 overflow-y-auto space-y-3 pr-1">
                  {guestsWithAuthor.map(guest => (
                    <Link key={guest.id} to={`/members/${guest.id}`} className="block">
                      <div className="flex items-center gap-3 hover:text-primary">
                        <Avatar className="size-10 text-foreground">
                          <AvatarImage src={guest.avatar} />
                          <AvatarFallback>
                            {guest.firstName.charAt(0)}
                            {guest.lastName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex flex-col">
                          <p className="text-sm font-medium">
                            {getMemberName(guest)}
                            {!event.public && event.type !== 'ANNIVERSARY' && guest.id === event.createdBy.id && (
                              <span className="ml-1 text-xs font-normal text-muted-foreground">{t('author-mention')}</span>
                            )}
                          </p>
                          {guest.nickname && (
                            <p className="text-sm text-muted-foreground">{guest.nickname}</p>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {t('close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
