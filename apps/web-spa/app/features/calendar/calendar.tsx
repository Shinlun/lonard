import type { CalendarEvent, ViewType } from 'calendarkit-pro'
import { Scheduler } from 'calendarkit-pro'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateEvent, useGetEvents } from '@/queries/events'
import EventCreateForm from './forms/event-create-form'
import EventUpdateForm from './forms/event-update-form'
import { createEventSchemaFromForm, eventSchemaToCalendarEvent, getDefaultEventFormValues } from './utils/event-form-mappers'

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
    return (apiEvents || []).map(event => eventSchemaToCalendarEvent(event))
  }, [apiEvents])

  function handleEventCreate(event: Partial<CalendarEvent>): void {
    const values = getDefaultEventFormValues(event)
    const now = new Date()
    const timezoneOffset = now.getTimezoneOffset()
    const localNow = new Date(now.getTime() - timezoneOffset * 60 * 1000).toISOString().slice(0, 16)
    const payload = createEventSchemaFromForm({
      ...values,
      startDate: values.startDate || localNow,
      endDate: values.endDate || localNow,
    })

    createEvent(payload)
  }

  function handleModalEventCreate(
    event: Parameters<NonNullable<Parameters<typeof Scheduler>[0]['renderEventForm']>>[0]['event'],
    onSave?: (event: Partial<CalendarEvent>) => void,
    onClose?: () => void,
  ): void {
    if (!event) {
      onClose?.()
      return
    }

    onSave?.(event)
    onClose?.()
  }

  function handleModalEventUpdate(
    event: CalendarEvent,
    onSave?: (event: Partial<CalendarEvent>) => void,
    onClose?: () => void,
  ): void {
    onSave?.(event)
    onClose?.()
  }

  return (
    <Scheduler
      events={events}
      view={view}
      onViewChange={setView}
      date={date}
      onDateChange={setDate}
      onEventCreate={handleEventCreate}
      renderEventForm={({ isOpen, onClose, event, initialDate, onSave, onDelete }) => {
        const schedulerEventId = event?.id ? String(event.id) : undefined
        const schedulerApiEventId = (event as { apiEventId?: string } | undefined)?.apiEventId
        const eventId = schedulerApiEventId || schedulerEventId
        const currentEvent = eventId
          ? apiEvents?.find((item) => {
              if (item.id === eventId) {
                return true
              }
              if (schedulerEventId && item.id === schedulerEventId) {
                return true
              }
              if (schedulerEventId && schedulerEventId.startsWith(`${item.id}-`)) {
                return true
              }
              return false
            })
          : undefined

        const fallbackEvent = eventId
          ? {
              id: eventId,
              title: event?.title || '',
              description: event?.description || null,
              startDate: event?.start ? new Date(event.start).toISOString() : new Date().toISOString(),
              endDate: event?.end ? new Date(event.end).toISOString() : (event?.start ? new Date(event.start).toISOString() : new Date().toISOString()),
              createdAt: new Date().toISOString(),
              allDay: event?.allDay ?? false,
              type: (event?.type as string | undefined) || 'event',
              recurrence: event?.recurrence
                ? {
                    ...event.recurrence,
                    until: event.recurrence.until ? new Date(event.recurrence.until).toISOString() : undefined,
                  }
                : null,
              public: (event?.public as boolean | undefined) ?? true,
              createdBy: {
                id: '',
                firstName: '',
                lastName: '',
                nickname: null,
                avatar: undefined,
              },
              guests: [],
            }
          : undefined

        if (currentEvent || fallbackEvent) {
          return (
            <EventUpdateForm
              open={isOpen}
              onOpenChange={(open) => {
                if (!open) {
                  onClose()
                }
              }}
              event={currentEvent || fallbackEvent!}
              onEventUpdate={(updatedEvent) => {
                handleModalEventUpdate(eventSchemaToCalendarEvent(updatedEvent), onSave, onClose)
              }}
              onEventDelete={(deletedEventId) => {
                onDelete?.(deletedEventId)
                onClose()
              }}
            />
          )
        }

        return (
          <EventCreateForm
            open={isOpen}
            onOpenChange={(open) => {
              if (!open) {
                onClose()
              }
            }}
            initialEvent={event ?? (initialDate ? { start: initialDate, end: initialDate } : undefined)}
            onEventCreate={(createdEvent) => {
              handleModalEventCreate(eventSchemaToCalendarEvent(createdEvent), onSave, onClose)
            }}
          />
        )
      }}
      isLoading={isLoading || isCreatingEvent}
      language={language as 'en' | 'fr' | undefined ?? 'fr'}
      locale={locale}
    />
  )
}
