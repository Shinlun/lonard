import type { EditableField } from './action-helpers'
import { z } from 'zod'
import { emailPreferencesSchema } from '../../auth/contracts/auth.contract'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { booleanField, changesSchema, changesToolSchema, getOwnPreferences, toPatchBody } from './action-helpers'

const EMAIL_FIELDS = {
  newContent: booleanField,
  eventsReminders: booleanField,
  recaps: booleanField,
} satisfies Record<keyof z.infer<typeof emailPreferencesSchema>, EditableField>

const updateEmailPreferencesPayloadSchema = z.strictObject({ changes: changesSchema(EMAIL_FIELDS) })

export type UpdateEmailPreferencesPayload = z.infer<typeof updateEmailPreferencesPayloadSchema>

/** Turns emails sent to the session user on or off. The preferences not in `changes` keep their value. */
export const updateEmailPreferencesAction = defineAssistantAction<UpdateEmailPreferencesPayload>({
  tool: {
    name: 'update_email_preferences',
    description: 'Proposes to turn on or off the emails Lonard sends to the user: newContent (new posts and albums), eventsReminders (event reminders), recaps (periodic recaps). Put every requested change in one call. The user sees a card with the old and new values and must confirm it. No other email preference exists: if the user asks for another one, say so and list these three. Read the current values with get_my_preferences first.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        changes: changesToolSchema(Object.keys(EMAIL_FIELDS), '"true" to receive these emails, "false" to stop them'),
      },
      required: ['changes'],
      additionalProperties: false,
    },
  },
  payloadSchema: updateEmailPreferencesPayloadSchema,
  async prepare({ changes }, api) {
    const { userId, emailPreferences } = await getOwnPreferences(api)
    // A preference that already has the requested value is not a change: it is not on the card
    const fields = changes
      .map(({ field, value }) => ({ name: field, oldValue: String(emailPreferences[field]), newValue: value }))
      .filter(({ oldValue, newValue }) => oldValue !== newValue)
    if (!fields.length) {
      throw new AssistantToolError('These email preferences already have the requested values: there is nothing to change.')
    }
    return {
      card: { isDestructive: false, fields, alsoDeleted: [] },
      snapshot: { userId, emailPreferences },
    }
  },
  steps: [
    {
      name: 'update_email_preferences',
      run: async ({ changes }, api) => {
        const { userId } = await getOwnPreferences(api)
        return api.call('PATCH', `/users/${userId}/email-preferences`, toPatchBody(EMAIL_FIELDS, changes))
      },
    },
  ],
})
