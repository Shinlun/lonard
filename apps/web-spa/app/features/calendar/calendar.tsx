import type { CalendarEvent, ViewType } from 'calendarkit-pro'
import { cn } from '@lonestone/ui/lib/utils'
import { Scheduler } from 'calendarkit-pro'
import { enGB, fr, it, ko, pl } from 'date-fns/locale'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { eventColors } from '@/hooks/useColors'
import { authClient } from '@/lib/auth-client'
import { useGetEvents, useUpdateEventById } from '@/queries/events'
import { formatDate } from '@/utils/date'
import EventCreateForm from './forms/event-create-form'
import EventDetailsModal from './forms/event-details-modal'
import EventUpdateForm from './forms/event-update-form'
import getCalendarTranslations from './utils/calendar-translations'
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
  const [searchParams, setSearchParams] = useSearchParams()

  const { t, i18n: { language } } = useTranslation()
  const { data: sessionData } = authClient.useSession()

  const [date, setDate] = useState(() => typeof searchParams.get('date') === 'string'
    ? new Date(String(searchParams.get('date')))
    : now)

  const [view, setView] = useState(() => typeof searchParams.get('view') === 'string'
    ? searchParams.get('view') as ViewType
    : getDefaultSchedulerView())

  const handleSearchParamsChange = useCallback((key: string, value: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set(key, value)
      return next
    })
  }, [setSearchParams])

  useEffect(() => {
    handleSearchParamsChange('date', formatDate(date, 'fr-FR', 'yyyy-MM-dd'))
  }, [date, handleSearchParamsChange])

  useEffect(() => {
    handleSearchParamsChange('view', view)
  }, [view, handleSearchParamsChange])

  const { data: apiEvents, isLoading, refetch: refetchEvents } = useGetEvents(date)

  useEffect(() => {
    refetchEvents()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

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

  const [showBirthdays, setShowBirthdays] = useState(true)
  const [showAnniversaries, setShowAnniversaries] = useState(true)
  const [showPublicEvents, setShowPublicEvents] = useState(true)
  const [showPrivateEvents, setShowPrivateEvents] = useState(true)

  const calendars = useMemo(() => [{
    id: 'birthdays',
    label: t('calendar-scheduler.birthdays'),
    color: eventColors.BIRTHDAY,
    active: showBirthdays,
  }, {
    id: 'anniversaries',
    label: t('calendar-scheduler.anniversaries'),
    color: eventColors.ANNIVERSARY,
    active: showAnniversaries,
  }, {
    id: 'public',
    label: t('calendar-scheduler.public'),
    color: eventColors.PUBLIC,
    active: showPublicEvents,
  }, {
    id: 'private',
    label: t('calendar-scheduler.private'),
    color: eventColors.PRIVATE,
    active: showPrivateEvents,
  }], [
    showBirthdays,
    showAnniversaries,
    showPublicEvents,
    showPrivateEvents,
    t,
  ])

  const events = useMemo<CalendarEvent[]>(() => {
    return (apiEvents || []).map(event => eventSchemaToCalendarEvent(event, calendars))
  }, [apiEvents, calendars])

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
    <div onPointerDownCapture={handleSchedulerPointerDownCapture} className="h-full">
      <Scheduler
        events={events}
        calendars={calendars}
        onCalendarToggle={(calendarId, active) => {
          if (calendarId === 'birthdays') {
            setShowBirthdays(active)
          }
          else if (calendarId === 'anniversaries') {
            setShowAnniversaries(active)
          }
          else if (calendarId === 'public') {
            setShowPublicEvents(active)
          }
          else if (calendarId === 'private') {
            setShowPrivateEvents(active)
          }
        }}
        view={view}
        onViewChange={setView}
        date={date}
        onDateChange={setDate}
        onEventUpdate={handleSchedulerEventUpdate}
        onEventResize={handleSchedulerEventResize}
        className={cn(
          // '[&_.flex-1.px-4.space-y-5.mt-5]:hidden', // hide calendars list
          '[&_.mt-auto.px-4.pt-5]:hidden', // hide timezone selector
        )}
        translations={getCalendarTranslations(t)}
        renderEventForm={({ isOpen, onClose, event, initialDate, onSave, onDelete }) => {
          const schedulerEventId = event?.id ? String(event.id) : undefined
          const schedulerApiEventId = (event as { apiEventId?: string } | undefined)?.apiEventId
          const selectedEventId = searchParams.get('event') ?? schedulerApiEventId ?? schedulerEventId

          if (searchParams.get('event')) {
            isOpen = true
          }

          const currentEvent = selectedEventId
            ? apiEvents?.find(item =>
                item.id === selectedEventId
                || (schedulerEventId && item.id === schedulerEventId)
                || (schedulerEventId && schedulerEventId.startsWith(`${item.id}-`)),
              )
            : undefined

          const handleCloseModal = () => {
            const newSearchParams = new URLSearchParams(window.location.search)
            newSearchParams.delete('event')
            setSearchParams(newSearchParams)
            onClose()
          }

          if (currentEvent) {
            const displayedEvent = currentEvent
            const isEventAuthor = displayedEvent.createdBy.id === currentMemberId

            if (!isEventAuthor || displayedEvent.type === 'BIRTHDAY' || displayedEvent.type === 'ANNIVERSARY') {
              return (
                <EventDetailsModal
                  open={isOpen}
                  onOpenChange={(open) => {
                    if (!open) {
                      handleCloseModal()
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
                    handleCloseModal()
                  }
                }}
                event={displayedEvent}
                onEventUpdate={(updatedEvent) => {
                  handleModalEventUpdate(eventSchemaToCalendarEvent(updatedEvent, calendars), onSave, handleCloseModal)
                }}
                onEventDelete={(deletedEventId) => {
                  onDelete?.(deletedEventId)
                  handleCloseModal()
                }}
                calendars={calendars}
              />
            )
          }

          if (selectedEventId && !currentEvent) {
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
                handleModalEventCreate(eventSchemaToCalendarEvent(createdEvent, calendars), onSave, onClose)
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
