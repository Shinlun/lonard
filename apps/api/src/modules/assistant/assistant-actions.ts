import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { z } from 'zod'
import type { AssistantActionCard } from './assistant-action.entity'
import { ApiMethod, ApiRequest, AssistantToolError, AssistantToolSession } from './assistant-tools'

/**
 * Write actions of the assistant. Each definition gives the model one tool, which only stores a
 * proposal (`AssistantActionService.propose`): Lonard data is written by the steps, run when the
 * user confirms the card. The steps call the existing HTTP routes with the confirming request's
 * cookie, so the access rights are checked at that moment.
 */
export interface AssistantActionDefinition<Payload extends object = Record<string, unknown>> {
  /** The tool of the action. Its name is the action type. Keep it constant (prompt cache). */
  tool: BetaTool
  /**
   * Validates the tool input. Reuse the existing Zod contracts, without `authUser`, `role` or
   * `createdBy` (management transfer is its own action): those fields are refused anyway.
   */
  payloadSchema: z.ZodType<Payload>
  /**
   * Reads the current data through the API and builds the card from it and the payload, never
   * from model text. Called when the action is proposed and again on confirmation: if the
   * `snapshot` differs, the data changed and nothing is run. Throw an `AssistantToolError` to
   * refuse the action with a message for the model.
   */
  prepare: (payload: Payload, api: AssistantActionApi) => Promise<{ card: AssistantActionCard, snapshot: unknown }>
  /** Run in order. The first failing step stops the action: the next ones are not run. */
  steps: AssistantActionStep<Payload>[]
}

export interface AssistantActionStep<Payload extends object = Record<string, unknown>> {
  /** Shown with its result, for example `create_member` */
  name: string
  /** Returns the step's output, given to the next steps by step name in `outputs`. */
  run: (payload: Payload, api: AssistantActionApi, outputs: Record<string, unknown>) => Promise<unknown>
}

/** Types a definition by its payload, and erases that type for the list of actions. */
export function defineAssistantAction<Payload extends object>(definition: AssistantActionDefinition<Payload>): AssistantActionDefinition {
  return definition as unknown as AssistantActionDefinition
}

/** A failed API call of a step, with the error code or message the API returned. */
export class AssistantActionStepError extends Error {}

/** The API, called with the session of the request: the user's access rights apply. */
export interface AssistantActionApi {
  /** Sends a request and returns the body of a 2xx response. Throws an `AssistantActionStepError` otherwise. */
  call: (method: ApiMethod, path: string, body?: unknown) => Promise<unknown>
}

export function createActionApi(apiRequest: ApiRequest, session: AssistantToolSession): AssistantActionApi {
  return {
    call: async (method, path, body) => {
      const response = await apiRequest(method, path, session, body)
      if (response.status < 200 || response.status >= 300) {
        const message = typeof response.body === 'object' && response.body && 'message' in response.body ? String(response.body.message) : ''
        throw new AssistantActionStepError(message || `HTTP ${response.status}`)
      }
      return response.body
    },
  }
}

/** Fields a payload never sets, at any depth: identity, roles and management come from elsewhere. */
export const FORBIDDEN_PAYLOAD_FIELDS = ['authUser', 'role', 'createdBy'] as const

/** Throws an `AssistantToolError` if the raw tool input sets a forbidden field. */
export function assertNoForbiddenFields(value: unknown, path: string[] = []): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoForbiddenFields(item, [...path, String(index)]))
    return
  }
  if (!value || typeof value !== 'object') {
    return
  }
  for (const [key, item] of Object.entries(value)) {
    if ((FORBIDDEN_PAYLOAD_FIELDS as readonly string[]).includes(key)) {
      throw new AssistantToolError(`The field ${[...path, key].join('.')} cannot be set by the assistant. Accounts, roles and profile management are changed in the app, or with their own action.`)
    }
    assertNoForbiddenFields(item, [...path, key])
  }
}

/**
 * The write actions offered to the model, in a fixed order (prompt cache). Empty until the
 * action types are added (members, relations, events).
 */
export const ASSISTANT_ACTION_DEFINITIONS: AssistantActionDefinition[] = []
