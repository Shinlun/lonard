import type { CalendarEvent, ViewType } from 'calendarkit-pro'
import { Scheduler } from 'calendarkit-pro'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateEvent, useGetEvents } from '@/queries/events'

const now = new Date()

export default function Calendar() {
  const [view, setView] = useState<ViewType>('week')
  const [date, setDate] = useState(now)
  const { i18n: { language } } = useTranslation()
  const { data: apiEvents, isLoading } = useGetEvents()
  const { mutate: createEvent, isPending: isCreatingEvent } = useCreateEvent()

  const locale = useMemo(() => {
    switch (language) {
      case 'en':
        return enGB
      case 'fr':
        return fr
      case 'it':
        return it
      case 'ko':
        return ko
      case 'pl':
        return pl
      default:
        return fr
    }
  }, [language])

  const events = useMemo<CalendarEvent[]>(() => {
    return (apiEvents || []).map(event => ({
      id: event.id,
      title: event.title,
      start: new Date(event.startDate),
      end: new Date(event.endDate),
      description: event.description || undefined,
      allDay: event.allDay,
      type: event.type,
      recurrence: event.recurrence
        ? {
            ...event.recurrence,
            until: event.recurrence.until ? new Date(event.recurrence.until) : undefined,
          }
        : undefined,
      guests: event.guests.map(guest => guest.id),
    }))
  }, [apiEvents])

  function handleEventCreate(event: Partial<CalendarEvent>): void {
    const startDate = event.start ?? new Date()
    const endDate = event.end ?? startDate

    createEvent({
      title: event.title?.trim() || 'New event',
      description: event.description || null,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      allDay: event.allDay,
      type: event.type || 'event',
      recurrence: event.recurrence
        ? {
            ...event.recurrence,
            until: event.recurrence.until?.toISOString(),
          }
        : null,
      guestIds: event.guests,
    })
  }

  return (
    <Scheduler
      events={events}
      view={view}
      onViewChange={setView}
      date={date}
      onDateChange={setDate}
      onEventCreate={handleEventCreate}
      isLoading={isLoading || isCreatingEvent}
      language={language as 'en' | 'fr' | undefined ?? 'fr'}
      locale={locale}
    />
  )
}
