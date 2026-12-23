import z from 'zod'
import { AssistantStatus } from '../assistant-budget'

export const assistantStatusSchema = z.object({
  status: z.enum(AssistantStatus),
  usagePercent: z.number().int().min(0).max(100),
  resetAt: z.coerce.date(),
}).meta({
  title: 'AssistantStatusSchema',
  description: 'Availability of the assistant for the current account. `usagePercent` is the higher of the account\'s and the common consumption, capped at 100.',
})

export type AssistantStatusDto = z.infer<typeof assistantStatusSchema>
