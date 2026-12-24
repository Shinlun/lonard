import type { AssistantActionDefinition } from './assistant-actions'
import { createEventAction } from './actions/create-event.action'
import { createMemberAction } from './actions/create-member.action'
import { createRelationAction } from './actions/create-relation.action'
import { deleteEventAction } from './actions/delete-event.action'
import { deleteMemberAction } from './actions/delete-member.action'
import { deleteRelationAction } from './actions/delete-relation.action'
import { transferManagementAction } from './actions/transfer-management.action'
import { updateEventAction } from './actions/update-event.action'
import { updateMemberAction } from './actions/update-member.action'
import { updateRelationAction } from './actions/update-relation.action'

/**
 * The write actions offered to the model, in a fixed order (prompt cache). Kept apart from
 * `assistant-actions.ts`, which the actions import, to avoid an import cycle.
 */
export const ASSISTANT_ACTION_DEFINITIONS: AssistantActionDefinition[] = [
  createMemberAction,
  updateMemberAction,
  transferManagementAction,
  deleteMemberAction,
  createRelationAction,
  updateRelationAction,
  deleteRelationAction,
  createEventAction,
  updateEventAction,
  deleteEventAction,
]
