import type { CreateEventSchema, EventSchema, UpdateEventSchema } from '@lonestone/openapi-generator'
import type { CalendarEvent } from 'calendarkit-pro'

export interface EventFormValues {
  title: string
  description: string
  startDate: string
  endDate: string
  allDay: boolean
  public: boolean
  guestIds: string[]
  hasRecurrence: boolean
  recurrenceFreq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  recurrenceUntil: string
}

function formatDateForInput(date?: Date | null): string {
  if (!date) {
    return ''
  }

  const timezoneOffset = date.getTimezoneOffset()
  const localDate = new Date(date.getTime() - timezoneOffset * 60 * 1000)

  return localDate.toISOString().slice(0, 16)
}

function formatDateOnlyForInput(date?: Date | null): string {
  if (!date) {
    return ''
  }

  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseInputDate(value: string, allDay: boolean): string {
  if (allDay && value.length <= 10) {
    return new Date(`${value}T00:00`).toISOString()
  }

  return new Date(value).toISOString()
}

function getRecurrenceFromForm(values: EventFormValues): CreateEventSchema['recurrence'] {
  if (!values.hasRecurrence) {
    return null
  }

  return {
    freq: values.recurrenceFreq,
    until: values.recurrenceUntil ? parseInputDate(values.recurrenceUntil, values.allDay) : undefined,
  }
}

export function getDefaultEventFormValues(input?: Partial<CalendarEvent>): EventFormValues {
  const recurrence = input?.recurrence

  return {
    title: input?.title || '',
    description: input?.description || '',
    startDate: input?.allDay ? formatDateOnlyForInput(input?.start) : formatDateForInput(input?.start),
    endDate: input?.allDay ? formatDateOnlyForInput(input?.end) : formatDateForInput(input?.end),
    allDay: input?.allDay ?? false,
    public: input?.public ?? true,
    guestIds: input?.guests ?? [],
    hasRecurrence: !!recurrence,
    recurrenceFreq: recurrence?.freq || 'WEEKLY',
    recurrenceUntil: formatDateForInput(recurrence?.until),
  }
}

export function createEventSchemaFromForm(values: EventFormValues): CreateEventSchema {
  return {
    title: values.title.trim(),
    description: values.description.trim() || null,
    startDate: parseInputDate(values.startDate, values.allDay),
    endDate: parseInputDate(values.endDate, values.allDay),
    allDay: values.allDay,
    type: 'EVENT',
    recurrence: getRecurrenceFromForm(values),
    public: values.public,
    guestIds: !values.public && values.guestIds.length ? values.guestIds : undefined,
  }
}

export function updateEventSchemaFromForm(values: EventFormValues): UpdateEventSchema {
  return createEventSchemaFromForm(values)
}

export function eventSchemaToCalendarEvent(event: EventSchema, calendars: {
  id: string
  label: string
  color: string
  active: boolean
}[]): CalendarEvent {
  const eventCalendar = event.type === 'BIRTHDAY'
    ? calendars.find(calendar => calendar.id === 'birthdays')
    : event.type === 'ANNIVERSARY'
      ? calendars.find(calendar => calendar.id === 'anniversaries')
      : event.public
        ? calendars.find(calendar => calendar.id === 'public')
        : calendars.find(calendar => calendar.id === 'private')

  return {
    id: event.id,
    apiEventId: event.id,
    title: event.title,
    description: event.description || undefined,
    start: new Date(event.startDate),
    end: new Date(event.endDate),
    allDay: event.allDay,
    type: event.type,
    public: event.public,
    guests: event.guests.map(guest => guest.id),
    guestMembers: event.guests,
    recurrence: event.recurrence
      ? {
          ...event.recurrence,
          until: event.recurrence.until ? new Date(event.recurrence.until) : undefined,
        }
      : undefined,
    color: eventCalendar?.color,
    calendarId: eventCalendar?.id,
  }
}
