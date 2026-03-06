import type { CalendarEvent, ViewType } from 'calendarkit-pro'
import { Scheduler } from 'calendarkit-pro'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateEvent, useGetEvents, useUpdateEventById } from '@/queries/events'
import EventCreateForm from './forms/event-create-form'
import EventUpdateForm from './forms/event-update-form'
import { createEventSchemaFromForm, eventSchemaToCalendarEvent, getDefaultEventFormValues } from './utils/event-form-mappers'

const now = new Date()
const lgBreakpointMediaQuery = '(min-width: 1024px)'

function getDefaultSchedulerView(): ViewType {
  if (typeof window !== 'undefined' && window.matchMedia(lgBreakpointMediaQuery).matches) {
    return 'month'
  }

  return 'day'
}

export default function Calendar() {
  const [view, setView] = useState<ViewType>(() => getDefaultSchedulerView())
  const [date, setDate] = useState(now)
  const { t, i18n: { language } } = useTranslation()
  const { data: apiEvents, isLoading } = useGetEvents()
  const { mutate: createEvent, isPending: isCreatingEvent } = useCreateEvent()
  const { mutate: updateEventById, isPending: isUpdatingEventDates } = useUpdateEventById()
  const lastDateUpdateRef = useRef<{ key: string, at: number } | null>(null)
  const blockedResizeUpdateRef = useRef<{ key: string, at: number } | null>(null)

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
  const schedulerTranslations = useMemo(() => {
    return {
      today: t('calendar-scheduler.today', { defaultValue: 'Today' }),
      month: t('calendar-scheduler.month', { defaultValue: 'Month' }),
      week: t('calendar-scheduler.week', { defaultValue: 'Week' }),
      day: t('calendar-scheduler.day', { defaultValue: 'Day' }),
      agenda: t('calendar-scheduler.agenda', { defaultValue: 'Agenda' }),
      resource: t('calendar-scheduler.resource', { defaultValue: 'Resource' }),
      createEvent: t('calendar-scheduler.create-event', { defaultValue: 'Create Event' }),
      editEvent: t('calendar-scheduler.edit-event', { defaultValue: 'Edit Event' }),
      delete: t('event-update-form.delete', { defaultValue: 'Delete' }),
      save: t('event-update-form.save', { defaultValue: 'Save' }),
      cancel: t('event-update-form.cancel', { defaultValue: 'Cancel' }),
      title: t('event-create-form.event-title', { defaultValue: 'Title' }),
      start: t('event-create-form.start-date', { defaultValue: 'Start' }),
      end: t('event-create-form.end-date', { defaultValue: 'End' }),
      allDay: t('event-create-form.all-day', { defaultValue: 'All day' }),
      description: t('event-create-form.event-description', { defaultValue: 'Description' }),
      repeat: t('event-create-form.repeat-event', { defaultValue: 'Repeat event' }),
      noRepeat: t('calendar-scheduler.no-repeat', { defaultValue: 'Does not repeat' }),
      selectCalendar: t('calendar-scheduler.select-calendar', { defaultValue: 'Select calendar' }),
      selectType: t('calendar-scheduler.select-type', { defaultValue: 'Select type' }),
      daily: t('event-create-form.daily', { defaultValue: 'Daily' }),
      weekly: t('event-create-form.weekly', { defaultValue: 'Weekly' }),
      monthly: t('event-create-form.monthly', { defaultValue: 'Monthly' }),
      yearly: t('event-create-form.yearly', { defaultValue: 'Yearly' }),
      event: t('calendar-scheduler.event', { defaultValue: 'Event' }),
      task: t('calendar-scheduler.task', { defaultValue: 'Task' }),
      appointmentSchedule: t('calendar-scheduler.appointment-schedule', { defaultValue: 'Appointment schedule' }),
      new: t('calendar-scheduler.new', { defaultValue: 'New' }),
      dateAndTime: t('calendar-scheduler.date-and-time', { defaultValue: 'Date & Time' }),
      timezone: t('calendar-scheduler.timezone', { defaultValue: 'Timezone' }),
      whosJoining: t('calendar-scheduler.whos-joining', { defaultValue: 'Who\'s joining?' }),
      suggestedTimes: t('calendar-scheduler.suggested-times', { defaultValue: 'Suggested times' }),
      viewSuggestions: t('calendar-scheduler.view-suggestions', { defaultValue: 'View suggestions' }),
      whereWillItBe: t('calendar-scheduler.where-will-it-be', { defaultValue: 'Where will it be?' }),
      location: t('calendar-scheduler.location', { defaultValue: 'Location' }),
      descriptionAndAttachments: t('calendar-scheduler.description-and-attachments', { defaultValue: 'Description & attachments' }),
      dragAndDrop: t('calendar-scheduler.drag-and-drop', { defaultValue: 'Drag & drop' }),
      guests: t('event-create-form.guests', { defaultValue: 'Guests' }),
      addAttachment: t('calendar-scheduler.add-attachment', { defaultValue: 'Add attachment' }),
      moreOptions: t('calendar-scheduler.more-options', { defaultValue: 'More options' }),
      doesNotRepeat: t('calendar-scheduler.does-not-repeat', { defaultValue: 'Does not repeat' }),
      locationHelpText: t('calendar-scheduler.location-help-text', { defaultValue: 'Add a place or meeting link' }),
      // Runtime-only keys used by calendarkit-pro sidebar.
      create: t('calendar-scheduler.create', { defaultValue: 'Create' }),
      calendars: t('calendar-scheduler.calendars', { defaultValue: 'Calendars' }),
      localTime: t('calendar-scheduler.local-time', { defaultValue: 'Local Time' }),
    }
  }, [t])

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

  function resolveApiEventId(event: CalendarEvent): string | undefined {
    const eventApiId = (event as { apiEventId?: string }).apiEventId
    if (eventApiId) {
      return eventApiId
    }

    const schedulerEventId = String(event.id)
    const matchedApiEvent = apiEvents?.find((item) => {
      if (item.id === schedulerEventId) {
        return true
      }

      return schedulerEventId.startsWith(`${item.id}-`)
    })

    return matchedApiEvent?.id
  }

  function handleEventDateUpdate(event: CalendarEvent, start: Date, end: Date): void {
    const eventId = resolveApiEventId(event)
    if (!eventId) {
      return
    }

    const updateKey = `${eventId}-${start.toISOString()}-${end.toISOString()}`
    const nowMs = Date.now()
    const lastUpdate = lastDateUpdateRef.current
    if (lastUpdate && lastUpdate.key === updateKey && nowMs - lastUpdate.at < 500) {
      return
    }
    lastDateUpdateRef.current = { key: updateKey, at: nowMs }

    updateEventById({
      id: eventId,
      body: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        allDay: event.allDay ?? false,
      },
    })
  }

  function handleSchedulerEventUpdate(event: CalendarEvent): void {
    const blockedResizeUpdate = blockedResizeUpdateRef.current
    const blockedKey = `${event.id}-${event.start.toISOString()}-${event.end.toISOString()}`
    if (blockedResizeUpdate && blockedResizeUpdate.key === blockedKey && Date.now() - blockedResizeUpdate.at < 750) {
      return
    }

    handleEventDateUpdate(event, event.start, event.end)
  }

  function handleSchedulerEventResize(event: CalendarEvent, start: Date, end: Date): void {
    if (event.allDay) {
      blockedResizeUpdateRef.current = {
        key: `${event.id}-${start.toISOString()}-${end.toISOString()}`,
        at: Date.now(),
      }
      return
    }

    handleEventDateUpdate(event, start, end)
  }

  function handleSchedulerPointerDownCapture(event: React.PointerEvent<HTMLDivElement>): void {
    const target = event.target
    if (!(target instanceof HTMLElement)) {
      return
    }

    // Workaround for calendarkit-pro: drag sensor starts on pointerdown while
    // resize handle listens to mousedown/touchstart. Blocking pointerdown on
    // the resize handle prevents accidental drag when resizing.
    if (target.closest('.cursor-ns-resize')) {
      event.stopPropagation()
    }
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
    <div onPointerDownCapture={handleSchedulerPointerDownCapture}>
      <Scheduler
        events={events}
        view={view}
        onViewChange={setView}
        date={date}
        onDateChange={setDate}
        onEventCreate={handleEventCreate}
        onEventUpdate={handleSchedulerEventUpdate}
        onEventResize={handleSchedulerEventResize}
        className="[&_.flex-1.px-4.space-y-5.mt-5]:hidden [&_.mt-auto.px-4.pt-5]:hidden"
        translations={schedulerTranslations as unknown as Parameters<typeof Scheduler>[0]['translations']}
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
        isLoading={isLoading || isCreatingEvent || isUpdatingEventDates}
        language={language as 'en' | 'fr' | undefined ?? 'fr'}
        locale={locale}
      />
    </div>
  )
}
