import type { CalendarEvent, ViewType } from 'calendarkit-pro'
import { Scheduler } from 'calendarkit-pro'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useColor } from '@/hooks/useColors'
import { authClient } from '@/lib/auth-client'
import { useGetEvents, useUpdateEventById } from '@/queries/events'
import EventCreateForm from './forms/event-create-form'
import EventDetailsModal from './forms/event-details-modal'
import EventUpdateForm from './forms/event-update-form'
import { eventSchemaToCalendarEvent } from './utils/event-form-mappers'

const now = new Date()
const lgBreakpointMediaQuery = '(min-width: 1024px)'
type SchedulerLanguage = NonNullable<Parameters<typeof Scheduler>[0]['language']>

function getDefaultSchedulerView(): ViewType {
  if (typeof window !== 'undefined' && window.matchMedia(lgBreakpointMediaQuery).matches) {
    return 'month'
  }

  return 'day'
}

function getNormalizedLanguage(language: string): string {
  return language.toLowerCase().split('-')[0]
}

function getSchedulerLanguage(language: string): SchedulerLanguage {
  return getNormalizedLanguage(language) === 'en' ? 'en' : 'fr'
}

export default function Calendar() {
  const [view, setView] = useState<ViewType>(() => getDefaultSchedulerView())
  const [date, setDate] = useState(now)
  const { t, i18n: { language } } = useTranslation()
  const { data: sessionData } = authClient.useSession()
  const { data: apiEvents, isLoading } = useGetEvents()
  const { mutate: updateEventById, isPending: isUpdatingEventDates } = useUpdateEventById()
  const lastDateUpdateRef = useRef<{ key: string, at: number } | null>(null)
  const blockedResizeUpdateRef = useRef<{ key: string, at: number } | null>(null)
  const currentMemberId: string | undefined = sessionData?.user?.member?.id

  const normalizedLanguage = useMemo(() => getNormalizedLanguage(language), [language])
  const schedulerLanguage = useMemo(() => getSchedulerLanguage(language), [language])
  const locale = useMemo(() => {
    switch (normalizedLanguage) {
      case 'en':
        return enGB
      case 'fr':
        return fr
      case 'it':
        return it
      case 'kr':
      case 'ko':
        return ko
      case 'pl':
        return pl
      default:
        return fr
    }
  }, [normalizedLanguage])

  const publicColor = useColor(1)
  const privateColor = useColor(9)

  const events = useMemo<CalendarEvent[]>(() => {
    return (apiEvents || []).map(event => eventSchemaToCalendarEvent(event, publicColor, privateColor))
  }, [apiEvents, publicColor, privateColor])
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

          if (currentEvent) {
            const displayedEvent = currentEvent
            const isEventAuthor = displayedEvent.createdBy.id === currentMemberId

            if (!isEventAuthor) {
              return (
                <EventDetailsModal
                  open={isOpen}
                  onOpenChange={(open) => {
                    if (!open) {
                      onClose()
                    }
                  }}
                  event={displayedEvent}
                />
              )
            }

            return (
              <EventUpdateForm
                open={isOpen}
                onOpenChange={(open) => {
                  if (!open) {
                    onClose()
                  }
                }}
                event={displayedEvent}
                onEventUpdate={(updatedEvent) => {
                  handleModalEventUpdate(eventSchemaToCalendarEvent(updatedEvent, publicColor, privateColor), onSave, onClose)
                }}
                onEventDelete={(deletedEventId) => {
                  onDelete?.(deletedEventId)
                  onClose()
                }}
              />
            )
          }

          if (eventId && !currentEvent) {
            return null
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
                handleModalEventCreate(eventSchemaToCalendarEvent(createdEvent, publicColor, privateColor), onSave, onClose)
              }}
            />
          )
        }}
        isLoading={isLoading || isUpdatingEventDates}
        language={schedulerLanguage}
        locale={locale}
      />
    </div>
  )
}
