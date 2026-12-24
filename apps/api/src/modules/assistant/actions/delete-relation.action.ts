import { z } from 'zod'
import { RelationType } from '../../relations/relations.entity'
import { defineAssistantAction } from '../assistant-actions'
import { describeRelation, fullName, getRelation, hasAnniversary, relationSnapshot, toDay } from './action-helpers'

const deleteRelationPayloadSchema = z.strictObject({
  memberId: z.uuid(),
  relationId: z.uuid(),
})

export type DeleteRelationPayload = z.infer<typeof deleteRelationPayloadSchema>

/** Deletes a family link. The API also deletes its wedding anniversary. */
export const deleteRelationAction = defineAssistantAction<DeleteRelationPayload>({
  tool: {
    name: 'delete_relation',
    description: 'Proposes to delete a family link (parent, spouse or partner) between two members, for example one added by mistake. The members are kept. The user sees a card and must confirm it. Read the relation id with get_member first. The user must manage one of the two profiles. To record a divorce or a separation, set the end date with update_relation instead.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of one of the two members, as read with get_member' },
        relationId: { type: 'string', description: 'Id of the relation, from get_member' },
      },
      required: ['memberId', 'relationId'],
      additionalProperties: false,
    },
  },
  payloadSchema: deleteRelationPayloadSchema,
  async prepare(payload, api) {
    const relation = await getRelation(api, payload.memberId, payload.relationId)
    return {
      card: {
        isDestructive: true,
        fields: [
          { name: 'relation', oldValue: describeRelation(relation), newValue: null },
          ...(relation.type === RelationType.PARENT
            ? []
            : [
                { name: 'startedAt', oldValue: toDay(relation.startedAt), newValue: null },
                { name: 'endedAt', oldValue: toDay(relation.endedAt), newValue: null },
              ]),
        ],
        alsoDeleted: hasAnniversary(relation) ? [`The wedding anniversary event of ${fullName(relation.member1)} and ${fullName(relation.member2)}`] : [],
      },
      snapshot: relationSnapshot(relation),
    }
  },
  steps: [
    {
      name: 'delete_relation',
      run: (payload, api) => api.call('DELETE', `/relations/${payload.relationId}`),
    },
  ],
})
