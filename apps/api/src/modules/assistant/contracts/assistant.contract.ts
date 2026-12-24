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
    role: z.enum([AssistantMessageRole.USER, AssistantMessageRole.ASSISTANT]),
    text: z.string(),
    createdAt: z.coerce.date(),
  })),
}).meta({
  title: 'AssistantConversationSchema',
  description: 'The conversation of the current account, displayable messages only: no tool calls, tool results, thinking or summaries.',
})

export type AssistantConversationDto = z.infer<typeof assistantConversationSchema>

/** Longest message a user can send, in characters. */
export const ASSISTANT_MESSAGE_MAX_LENGTH = 4000

export const sendAssistantMessageSchema = z.object({
  text: z.string().trim().min(1).max(ASSISTANT_MESSAGE_MAX_LENGTH),
}).meta({
  title: 'SendAssistantMessageSchema',
  description: 'A message to the assistant. The answer is streamed as server-sent events (AssistantStreamEventSchema).',
})

export type SendAssistantMessageDto = z.infer<typeof sendAssistantMessageSchema>

/** Why an answer stopped without completing. Later issues can add codes. */
export enum AssistantErrorCode {
  /** The account's or the common limit was reached during the answer */
  LIMIT_REACHED = 'limit_reached',
  /** Anthropic refused the call: the API credits are used up */
  CREDITS_EXHAUSTED = 'credits_exhausted',
  /** The model declined to answer (`refusal`) */
  REFUSAL = 'refusal',
  /** The answer was too long (`max_tokens`) or the conversation too long for the model */
  TOO_LONG = 'too_long',
  /** A tool call could not be generated (`schema_enforcement_failed`) */
  TOOL_INPUT_FAILED = 'tool_input_failed',
  /** The answer needed more than the allowed number of model calls */
  TOO_MANY_STEPS = 'too_many_steps',
  UNKNOWN = 'unknown',
}

/**
 * Events of `POST /assistant/messages`, sent as SSE `data:` lines (JSON), the SSE `event:` field
 * being the same `type`. Later issues can add event types (tool progress, confirmations).
 */
export const assistantStreamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), code: z.enum(AssistantErrorCode) }),
]).meta({
  title: 'AssistantStreamEventSchema',
  description: 'A server-sent event of the assistant answer stream: a text delta, the end of the answer, or an error that ends it.',
})

export type AssistantStreamEvent = z.infer<typeof assistantStreamEventSchema>
