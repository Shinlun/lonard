import type { EditableField } from './action-helpers'
import { z } from 'zod'
import { EventType } from '../../events/events.entity'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { booleanField, cardValue, changesSchema, changesToolSchema, enumField, EVENT_RECURRENCES, eventCardDate, eventDate, eventSnapshot, getEvent, textField, toPatchBody, toRecurrence } from './action-helpers'

const dateField: EditableField = {
  validate: value => eventDate.safeParse(value).success ? undefined : 'must be YYYY-MM-DD or an ISO date-time with its UTC offset',
  toApi: value => value,
}

/** The fields of `PATCH /events/:id` the assistant may change. Not the guests. */
const EVENT_FIELDS = {
  title: textField(true),
  description: textField(),
  startDate: dateField,
  endDate: dateField,
  allDay: booleanField,
  recurrence: { ...enumField(EVENT_RECURRENCES), toApi: toRecurrence },
  public: booleanField,
} satisfies Record<string, EditableField>

type EventField = keyof typeof EVENT_FIELDS

const updateEventPayloadSchema = z.strictObject({
  eventId: z.uuid(),
  changes: changesSchema(EVENT_FIELDS),
})

export type UpdateEventPayload = z.infer<typeof updateEventPayloadSchema>

/** Birthdays and wedding anniversaries follow the member and the relation: they are not edited directly. */
export function assertEditableEvent(type: EventType): void {
  if (type === EventType.BIRTHDAY) {
    throw new AssistantToolError('A birthday event follows the birth date of the member: change the birth date with update_member instead.')
  }
  if (type === EventType.ANNIVERSARY) {
    throw new AssistantToolError('A wedding anniversary event follows the start date of the spouse link: change that date with update_relation instead.')
  }
}

/** Changes an event of the calendar. Only its author can. */
export const updateEventAction = defineAssistantAction<UpdateEventPayload>({
  tool: {
    name: 'update_event',
    description: 'Proposes to change an event of the calendar (title, description, dates, all day, recurrence, visibility). The user sees a card with the old and new values and must confirm it. Read the event with get_event first. Only the member who created the event can change it. Birthdays and wedding anniversaries are changed through the member or the spouse link instead.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Id of the event, from list_events' },
        changes: changesToolSchema(Object.keys(EVENT_FIELDS), 'New value. Dates as in create_event. allDay and public: "true" or "false". recurrence: none, DAILY, WEEKLY, MONTHLY or YEARLY. "" clears the description'),
      },
      required: ['eventId', 'changes'],
      additionalProperties: false,
    },
  },
  payloadSchema: updateEventPayloadSchema,
  async prepare(payload, api) {
    const event = await getEvent(api, payload.eventId)
    assertEditableEvent(event.type)
    const snapshot = eventSnapshot(event)
    const change = (field: EventField) => payload.changes.find(item => item.field === field)?.value
    const startDate = change('startDate') ?? snapshot.startDate
    const endDate = change('endDate') ?? snapshot.endDate
    if (new Date(endDate) < new Date(startDate)) {
      throw new AssistantToolError('The end date cannot be before the start date.')
    }
    const current: Record<EventField, string | null> = {
      title: event.title,
      description: cardValue(event.description),
      startDate: eventCardDate(event.startDate, event.allDay),
      endDate: eventCardDate(event.endDate, event.allDay),
      allDay: String(event.allDay),
      recurrence: snapshot.recurrence,
      public: String(event.public),
    }
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'event', newValue: event.title },
          ...payload.changes.map(({ field, value }) => ({ name: field, oldValue: current[field], newValue: cardValue(value.trim()) })),
        ],
        alsoDeleted: [],
      },
      snapshot,
    }
  },
  steps: [
    {
      name: 'update_event',
      run: (payload, api) => api.call('PATCH', `/events/${payload.eventId}`, toPatchBody(EVENT_FIELDS, payload.changes)),
    },
  ],
})
