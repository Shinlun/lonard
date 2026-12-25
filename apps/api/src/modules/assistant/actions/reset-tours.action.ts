import { z } from 'zod'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { getOwnPreferences } from './action-helpers'

const resetToursPayloadSchema = z.strictObject({})

/** Makes the guided tours start again for the session user, like "Replay the tours" in the settings. */
export const resetToursAction = defineAssistantAction<z.infer<typeof resetToursPayloadSchema>>({
  tool: {
    name: 'reset_tours',
    description: 'Proposes to replay the guided tours of the app for the user: all of them, a single one cannot be chosen. The user sees a card and must confirm it. Each tour then starts again when the user opens its page, the main one on the home page.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
    },
  },
  payloadSchema: resetToursPayloadSchema,
  async prepare(_payload, api) {
    const { userId, completedTours } = await getOwnPreferences(api)
    if (!Object.keys(completedTours).length) {
      throw new AssistantToolError('No guided tour is completed yet: each one already starts when the user opens its page, the main one on the home page. There is nothing to reset.')
    }
    return {
      card: {
        isDestructive: false,
        fields: [{ name: 'tours', newValue: 'replay' }],
        alsoDeleted: [],
      },
      // Not the completed tours: finishing one while the card is shown does not change what it does
      snapshot: { userId },
    }
  },
  steps: [
    { name: 'reset_tours', run: (_payload, api) => api.call('DELETE', '/users/me/tours') },
  ],
})
