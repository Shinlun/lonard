import type { AssistantActionDefinition } from './assistant-actions'
import { createMemberAction } from './actions/create-member.action'

/**
 * The write actions offered to the model, in a fixed order (prompt cache). Kept apart from
 * `assistant-actions.ts`, which the actions import, to avoid an import cycle.
 */
export const ASSISTANT_ACTION_DEFINITIONS: AssistantActionDefinition[] = [
  createMemberAction,
]
