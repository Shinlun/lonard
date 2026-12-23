import z from 'zod'
import { AssistantStatus } from '../assistant-budget'
import { AssistantMessageRole } from '../assistant-conversation.entity'

export const assistantStatusSchema = z.object({
  status: z.enum(AssistantStatus),
  usagePercent: z.number().int().min(0).max(100),
  resetAt: z.coerce.date(),
}).meta({
  title: 'AssistantStatusSchema',
  description: 'Availability of the assistant for the current account. `usagePercent` is the higher of the account\'s and the common consumption, capped at 100.',
})

export type AssistantStatusDto = z.infer<typeof assistantStatusSchema>

export const assistantConversationSchema = z.object({
  messages: z.array(z.object({
    id: z.uuid(),
    role: z.enum(AssistantMessageRole),
    text: z.string(),
    createdAt: z.coerce.date(),
  })),
}).meta({
  title: 'AssistantConversationSchema',
  description: 'The conversation of the current account, displayable messages only: no tool calls, tool results, thinking or summaries.',
})

export type AssistantConversationDto = z.infer<typeof assistantConversationSchema>
