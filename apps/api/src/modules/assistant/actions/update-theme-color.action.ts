import { z } from 'zod'
import { uiPreferencesSchema } from '../../auth/contracts/auth.contract'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { getOwnPreferences } from './action-helpers'

const primaryColorSchema = uiPreferencesSchema.shape.primaryColor

const updateThemeColorPayloadSchema = z.strictObject({ primaryColor: primaryColorSchema })

export type UpdateThemeColorPayload = z.infer<typeof updateThemeColorPayloadSchema>

/** Changes the theme color of the session user. The other UI preferences are not offered. */
export const updateThemeColorAction = defineAssistantAction<UpdateThemeColorPayload>({
  tool: {
    name: 'update_theme_color',
    description: `Proposes to change the user's own theme color. The user sees a card with the old and new color and must confirm it. Available colors: ${primaryColorSchema.options.join(', ')}. If the user asks for any other color, do not call this tool with a close one: say it is not available and list the available colors. Read the current color with get_my_preferences first.`,
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        primaryColor: { type: 'string', enum: [...primaryColorSchema.options] },
      },
      required: ['primaryColor'],
      additionalProperties: false,
    },
  },
  payloadSchema: updateThemeColorPayloadSchema,
  async prepare({ primaryColor }, api) {
    const { userId, uiPreferences } = await getOwnPreferences(api)
    if (uiPreferences.primaryColor === primaryColor) {
      throw new AssistantToolError(`The theme color is already ${primaryColor}: there is nothing to change.`)
    }
    return {
      card: {
        isDestructive: false,
        fields: [{ name: 'primaryColor', oldValue: uiPreferences.primaryColor, newValue: primaryColor }],
        alsoDeleted: [],
      },
      snapshot: { userId, primaryColor: uiPreferences.primaryColor },
    }
  },
  steps: [
    {
      name: 'update_theme_color',
      run: async ({ primaryColor }, api) => {
        const { userId } = await getOwnPreferences(api)
        return api.call('PATCH', `/users/${userId}/ui-preferences`, { primaryColor })
      },
    },
  ],
})
