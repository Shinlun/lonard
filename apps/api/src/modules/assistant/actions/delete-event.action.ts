import { z } from 'zod'
import { defineAssistantAction } from '../assistant-actions'
import { eventCardDate, eventSnapshot, getEvent } from './action-helpers'
import { assertEditableEvent } from './update-event.action'

const deleteEventPayloadSchema = z.strictObject({
  eventId: z.uuid(),
})

export type DeleteEventPayload = z.infer<typeof deleteEventPayloadSchema>

/** Deletes an event of the calendar, with its notifications. Only its author can. */
export const deleteEventAction = defineAssistantAction<DeleteEventPayload>({
  tool: {
    name: 'delete_event',
    description: 'Proposes to delete an event of the calendar. The user sees a card and must confirm it. Only the member who created the event can delete it. Birthdays and wedding anniversaries cannot be deleted: they follow the member and the spouse link.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        eventId: { type: 'string', description: 'Id of the event, from list_events' },
      },
      required: ['eventId'],
      additionalProperties: false,
    },
  },
  payloadSchema: deleteEventPayloadSchema,
  async prepare(payload, api) {
    const event = await getEvent(api, payload.eventId)
    assertEditableEvent(event.type)
    return {
      card: {
        isDestructive: true,
        fields: [
          { name: 'event', oldValue: event.title, newValue: null },
          { name: 'startDate', oldValue: eventCardDate(event.startDate, event.allDay), newValue: null },
        ],
        alsoDeleted: [],
      },
      snapshot: eventSnapshot(event),
    }
  },
  steps: [
    {
      name: 'delete_event',
      run: (payload, api) => api.call('DELETE', `/events/${payload.eventId}`),
    },
  ],
})
