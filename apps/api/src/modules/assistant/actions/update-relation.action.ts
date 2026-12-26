import type { EditableField } from './action-helpers'
import { z } from 'zod'
import { RelationType } from '../../relations/relations.entity'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { changesSchema, changesToolSchema, dayField, describeRelation, fullName, getRelation, hasAnniversary, relationSnapshot, toDay, toPatchBody } from './action-helpers'

/** `PATCH /relations/:id` only changes the dates. */
const RELATION_FIELDS = {
  startedAt: dayField(),
  endedAt: dayField(),
} satisfies Record<string, EditableField>

const updateRelationPayloadSchema = z.strictObject({
  memberId: z.uuid(),
  relationId: z.uuid(),
  changes: changesSchema(RELATION_FIELDS),
})

export type UpdateRelationPayload = z.infer<typeof updateRelationPayloadSchema>

/**
 * Changes the start or end date of a spouse or partner relation. The API creates, moves or
 * deletes the wedding anniversary to match.
 */
export const updateRelationAction = defineAssistantAction<UpdateRelationPayload>({
  tool: {
    name: 'update_relation',
    description: 'Proposes to change the start (wedding) or end (divorce, separation) date of a spouse or partner link. The user sees a card with the old and new dates and must confirm it. Read the relation id with get_member first. The user must manage one of the two profiles. A parent link has no dates, and the type of a link cannot change: delete it and create another one.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of one of the two members, as read with get_member' },
        relationId: { type: 'string', description: 'Id of the relation, from get_member' },
        changes: changesToolSchema(Object.keys(RELATION_FIELDS), 'New date YYYY-MM-DD, or "" to clear it'),
      },
      required: ['memberId', 'relationId', 'changes'],
      additionalProperties: false,
    },
  },
  payloadSchema: updateRelationPayloadSchema,
  async prepare(payload, api) {
    const relation = await getRelation(api, payload.memberId, payload.relationId)
    if (relation.type === RelationType.PARENT) {
      throw new AssistantToolError('A parent link has no dates.')
    }
    const current = { startedAt: toDay(relation.startedAt), endedAt: toDay(relation.endedAt) }
    const next = { ...current, ...Object.fromEntries(payload.changes.map(({ field, value }) => [field, value || null])) }
    if (next.startedAt && next.endedAt && next.startedAt > next.endedAt) {
      throw new AssistantToolError('The end date cannot be before the start date.')
    }
    const removesAnniversary = hasAnniversary(relation) && !hasAnniversary({ type: relation.type, ...next })
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'relation', newValue: describeRelation(relation) },
          ...payload.changes.map(({ field, value }) => ({ name: field, oldValue: current[field], newValue: value || null })),
        ],
        alsoDeleted: removesAnniversary ? [`The wedding anniversary event of ${fullName(relation.member1)} and ${fullName(relation.member2)}`] : [],
      },
      snapshot: relationSnapshot(relation),
    }
  },
  steps: [
    {
      name: 'update_relation',
      run: (payload, api) => api.call('PATCH', `/relations/${payload.relationId}`, toPatchBody(RELATION_FIELDS, payload.changes)),
    },
  ],
})
