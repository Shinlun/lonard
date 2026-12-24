import z from 'zod'
import { AssistantActionLinkType, AssistantActionReason, AssistantActionStatus, AssistantActionStepStatus } from '../assistant-action.entity'
import { AssistantKeySource } from '../assistant-api-key'
import { AssistantStatus } from '../assistant-budget'
import { AssistantMessageRole } from '../assistant-conversation.entity'

export const assistantStatusSchema = z.object({
  status: z.enum(AssistantStatus),
  usagePercent: z.number().int().min(0).max(100),
  resetAt: z.coerce.date(),
  keySource: z.enum(AssistantKeySource),
  /** Last four characters of the personal key, null with the common key. The key itself is never returned. */
  keyLastFour: z.string().length(4).nullable(),
  /** Whether the account can add a personal key (`PUT /assistant/api-key`) */
  isPersonalKeyAvailable: z.boolean(),
}).meta({
  title: 'AssistantStatusSchema',
  description: 'Availability of the assistant for the current account. `usagePercent` is the higher of the account\'s and the common consumption, capped at 100. With a personal key (`keySource` `personal`), the limits do not apply and `usagePercent` is 0.',
})

export type AssistantStatusDto = z.infer<typeof assistantStatusSchema>

/** Longest message a user can send, in characters. */
export const ASSISTANT_MESSAGE_MAX_LENGTH = 4000

export const sendAssistantMessageSchema = z.object({
  text: z.string().trim().min(1).max(ASSISTANT_MESSAGE_MAX_LENGTH),
}).meta({
  title: 'SendAssistantMessageSchema',
  description: 'A message to the assistant. The answer is streamed as server-sent events (AssistantStreamEventSchema).',
})

export type SendAssistantMessageDto = z.infer<typeof sendAssistantMessageSchema>

/** The format is checked by the service, not here: a validation error must never quote the key. */
export const setAssistantApiKeySchema = z.object({
  apiKey: z.string().trim().min(1).max(500),
}).meta({
  title: 'SetAssistantApiKeySchema',
  description: 'A personal Claude Console API key (`sk-ant-api...`). Subscription tokens (`sk-ant-oat...`) are refused.',
})

export type SetAssistantApiKeyDto = z.infer<typeof setAssistantApiKeySchema>

/** Why an answer stopped without completing. Later issues can add codes. */
export enum AssistantErrorCode {
  /** The account's or the common limit was reached during the answer */
  LIMIT_REACHED = 'limit_reached',
  /** Anthropic refused the call: the API credits are used up */
  CREDITS_EXHAUSTED = 'credits_exhausted',
  /** Anthropic refused the account's personal key (revoked or no longer allowed). The common key is not used instead. */
  PERSONAL_KEY_REFUSED = 'personal_key_refused',
  /** The account's personal key has no credit left. The common key is not used instead. */
  PERSONAL_KEY_NO_CREDIT = 'personal_key_no_credit',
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

export const assistantActionSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  status: z.enum(AssistantActionStatus),
  reason: z.enum(AssistantActionReason).nullable(),
  card: z.object({
    isDestructive: z.boolean(),
    fields: z.array(z.object({ name: z.string(), oldValue: z.string().nullable().optional(), newValue: z.string().nullable() })),
    alsoDeleted: z.array(z.string()),
  }),
  steps: z.array(z.object({
    name: z.string(),
    status: z.enum(AssistantActionStepStatus),
    error: z.string().optional(),
    /** What a done step created, for example the member to open */
    link: z.object({ type: z.enum(AssistantActionLinkType), id: z.uuid() }).optional(),
  })),
  expiresAt: z.coerce.date(),
  createdAt: z.coerce.date(),
}).meta({
  title: 'AssistantActionSchema',
  description: 'A change proposed by the assistant. Nothing is changed until it is confirmed. The card is built from the validated data, not from model text. After a confirmation, `steps` lists what was done, what failed and what was not run.',
})

export type AssistantActionDto = z.infer<typeof assistantActionSchema>

export const assistantConversationSchema = z.object({
  messages: z.array(z.object({
    id: z.uuid(),
    role: z.enum(AssistantMessageRole),
    text: z.string(),
    createdAt: z.coerce.date(),
  })),
  actions: z.array(assistantActionSchema.extend({
    afterMessageId: z.uuid().nullable(),
  })),
}).meta({
  title: 'AssistantConversationSchema',
  description: 'The conversation of the current account, displayable messages only: no tool calls, tool results, thinking or summaries. `actions` are its cards, oldest first, each shown after the message `afterMessageId` (null: before the first message). A pending card past its expiry is returned as expired.',
})

export type AssistantConversationDto = z.infer<typeof assistantConversationSchema>

/** Pages the assistant can open. The front maps each one to a route and ignores unknown ones. */
export enum AssistantPage {
  HOME = 'home',
  TIMELINE = 'timeline',
  CALENDAR = 'calendar',
  MEMBERS = 'members',
  MEMBER = 'member',
  GENEALOGY = 'genealogy',
  SETTINGS = 'settings',
}

const pagesWithoutMember = [AssistantPage.HOME, AssistantPage.TIMELINE, AssistantPage.CALENDAR, AssistantPage.MEMBERS, AssistantPage.SETTINGS] as const

export const assistantDestinationSchema = z.discriminatedUnion('page', [
  z.object({ page: z.enum(pagesWithoutMember) }),
  z.object({ page: z.literal(AssistantPage.MEMBER), memberId: z.uuid() }),
  z.object({ page: z.literal(AssistantPage.GENEALOGY), memberId: z.uuid().optional() }),
]).meta({
  title: 'AssistantDestinationSchema',
  description: 'A page the assistant opens: a typed destination, never a URL. `genealogy` is centered on `memberId` when given.',
})

export type AssistantDestination = z.infer<typeof assistantDestinationSchema>

/** Input of the `navigate` tool: strict tools send every property, `memberId` is null when unused. */
export const assistantNavigationInputSchema = z.discriminatedUnion('page', [
  z.strictObject({ page: z.enum(pagesWithoutMember), memberId: z.null().optional() }).transform(({ page }) => ({ page })),
  z.strictObject({ page: z.literal(AssistantPage.MEMBER), memberId: z.uuid() }),
  z.strictObject({ page: z.literal(AssistantPage.GENEALOGY), memberId: z.uuid().nullable().optional() })
    .transform(({ page, memberId }) => (memberId ? { page, memberId } : { page })),
]).pipe(assistantDestinationSchema)

/**
 * Events of `POST /assistant/messages` and `POST /assistant/actions/:id/confirm`, sent as SSE `data:` lines (JSON), the SSE `event:` field
 * being the same `type`.
 */
export const assistantStreamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({ type: z.literal('action'), action: assistantActionSchema }),
  z.object({ type: z.literal('navigate'), destination: assistantDestinationSchema }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), code: z.enum(AssistantErrorCode) }),
]).meta({
  title: 'AssistantStreamEventSchema',
  description: 'A server-sent event of the assistant answer stream: a text delta, an action card (proposed, or its final state after a confirmation), a page to open (only while the answer streams: never replayed), the end of the answer, or an error that ends it.',
})

export type AssistantStreamEvent = z.infer<typeof assistantStreamEventSchema>
