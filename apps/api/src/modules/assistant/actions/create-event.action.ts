import { z } from 'zod'
import { defineAssistantAction } from '../assistant-actions'
import { cardValue, EVENT_RECURRENCES, eventDate, fullName, getMember, toRecurrence } from './action-helpers'

const createEventPayloadSchema = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string(),
  startDate: eventDate,
  endDate: eventDate,
  allDay: z.boolean(),
  recurrence: z.enum(EVENT_RECURRENCES),
  public: z.boolean(),
  guestIds: z.array(z.uuid()).refine(ids => new Set(ids).size === ids.length, 'must not repeat a guest'),
}).refine(({ startDate, endDate }) => new Date(startDate) <= new Date(endDate), 'endDate must not be before startDate').refine(({ allDay, startDate, endDate }) => !allDay || (startDate.length === 10 && endDate.length === 10), 'an all-day event has dates YYYY-MM-DD')

export type CreateEventPayload = z.infer<typeof createEventPayloadSchema>

/**
 * Adds an event to the calendar, created by the user's member. Birthdays and wedding
 * anniversaries are not created here: the API makes them from the birth date and the spouse
 * relation.
 */
export const createEventAction = defineAssistantAction<CreateEventPayload>({
  tool: {
    name: 'create_event',
    description: 'Proposes to add an event to the calendar (a family gathering, a trip...), created by the user. The user sees a card and must confirm it. Never use it for a birthday or a wedding anniversary: they come with the birth date of a member (update_member) and the start date of a spouse link (update_relation). Ask for the date, and the time unless it lasts all day.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string', description: '"" for none' },
        startDate: { type: 'string', description: 'YYYY-MM-DD for an all-day event, else an ISO date-time with the user\'s UTC offset, for example 2026-07-14T18:00:00+02:00' },
        endDate: { type: 'string', description: 'Same format as startDate. The same day as startDate for a one-day event' },
        allDay: { type: 'boolean' },
        recurrence: { type: 'string', enum: [...EVENT_RECURRENCES], description: '"none" for a one-off event' },
        public: { type: 'boolean', description: 'true: every member sees it. false: only the user and the guests' },
        guestIds: { type: 'array', items: { type: 'string' }, description: 'Member ids of the guests, from search_members. Can be empty' },
      },
      required: ['title', 'description', 'startDate', 'endDate', 'allDay', 'recurrence', 'public', 'guestIds'],
      additionalProperties: false,
    },
  },
  payloadSchema: createEventPayloadSchema,
  async prepare(payload, api) {
    const guests = await Promise.all(payload.guestIds.map(id => getMember(api, id)))
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'title', newValue: payload.title.trim() },
          { name: 'description', newValue: cardValue(payload.description.trim()) },
          { name: 'startDate', newValue: payload.startDate },
          { name: 'endDate', newValue: payload.endDate },
          { name: 'allDay', newValue: String(payload.allDay) },
          { name: 'recurrence', newValue: payload.recurrence },
          { name: 'public', newValue: String(payload.public) },
          { name: 'guests', newValue: guests.length ? guests.map(fullName).join(', ') : null },
        ],
        alsoDeleted: [],
      },
      snapshot: { guests: guests.map(guest => ({ id: guest.id, firstName: guest.firstName, lastName: guest.lastName })) },
    }
  },
  steps: [
    {
      name: 'create_event',
      run: (payload, api) => api.call('POST', '/events', {
        title: payload.title.trim(),
        description: payload.description.trim() || null,
        startDate: payload.startDate,
        endDate: payload.endDate,
        allDay: payload.allDay,
        recurrence: toRecurrence(payload.recurrence),
        public: payload.public,
        guestIds: payload.guestIds,
      }),
    },
  ],
})
