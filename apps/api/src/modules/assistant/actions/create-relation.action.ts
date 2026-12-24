import type { MemberDto } from '../../members/contracts/members.contract'
import { z } from 'zod'
import { RelationType } from '../../relations/relations.entity'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { fullName, getMember, hasAnniversary, isoDay } from './action-helpers'

const MAX_PARENTS = 2

const optionalDay = z.union([z.literal(''), isoDay])

const createRelationPayloadSchema = z.strictObject({
  type: z.enum(RelationType),
  member1Id: z.uuid(),
  member2Id: z.uuid(),
  startedAt: optionalDay,
  endedAt: optionalDay,
}).refine(({ member1Id, member2Id }) => member1Id !== member2Id, 'a member cannot be related to themselves').refine(({ type, startedAt, endedAt }) => type !== RelationType.PARENT || (!startedAt && !endedAt), 'a parent relation has no dates').refine(({ startedAt, endedAt }) => !startedAt || !endedAt || startedAt <= endedAt, 'endedAt must not be before startedAt')

export type CreateRelationPayload = z.infer<typeof createRelationPayloadSchema>

/** The relation ids between two members, from the relations of the first one. */
function relationIdsBetween(member: MemberDto, otherId: string) {
  return member.relations
    .filter(({ member1, member2 }) => member1.id === otherId || member2.id === otherId)
    .map(({ id }) => id)
    .sort()
}

const parentCount = (member: MemberDto) => member.relations.filter(({ type, member2 }) => type === RelationType.PARENT && member2.id === member.id).length

/**
 * Adds a family link between two existing members: a parent, a spouse or a partner. The API
 * creates the wedding anniversary of a current spouse relation with a start date.
 */
export const createRelationAction = defineAssistantAction<CreateRelationPayload>({
  tool: {
    name: 'create_relation',
    description: 'Proposes to add a family link between two existing members: parent, spouse (married) or partner. The user sees a card and must confirm it. The user must manage one of the two profiles. Two members have at most one link, and a member at most 2 parents. A spouse link with a start date and no end date creates the wedding anniversary event.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: Object.values(RelationType) },
        member1Id: { type: 'string', description: 'Member id. For a parent link, the parent' },
        member2Id: { type: 'string', description: 'Member id. For a parent link, the child' },
        startedAt: { type: 'string', description: 'Wedding or start date YYYY-MM-DD, or "" if unknown. Always "" for a parent link' },
        endedAt: { type: 'string', description: 'Divorce or end date YYYY-MM-DD, "" if the relation is current. Always "" for a parent link' },
      },
      required: ['type', 'member1Id', 'member2Id', 'startedAt', 'endedAt'],
      additionalProperties: false,
    },
  },
  payloadSchema: createRelationPayloadSchema,
  async prepare(payload, api) {
    const [member1, member2] = await Promise.all([getMember(api, payload.member1Id), getMember(api, payload.member2Id)])
    const existingIds = relationIdsBetween(member1, member2.id)
    if (existingIds.length) {
      throw new AssistantToolError(`${fullName(member1)} and ${fullName(member2)} are already linked (relation ${existingIds.join(', ')}). Change or delete that relation instead.`)
    }
    if (payload.type === RelationType.PARENT && parentCount(member2) >= MAX_PARENTS) {
      throw new AssistantToolError(`${fullName(member2)} already has ${MAX_PARENTS} parents.`)
    }
    const isParent = payload.type === RelationType.PARENT
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'type', newValue: payload.type },
          { name: isParent ? 'parent' : 'member', newValue: fullName(member1) },
          { name: isParent ? 'child' : 'member', newValue: fullName(member2) },
          ...(isParent ? [] : [{ name: 'startedAt', newValue: payload.startedAt || null }, { name: 'endedAt', newValue: payload.endedAt || null }]),
          ...(hasAnniversary(payload) ? [{ name: 'anniversaryEvent', newValue: payload.startedAt }] : []),
        ],
        alsoDeleted: [],
      },
      snapshot: {
        member1: { id: member1.id, firstName: member1.firstName, lastName: member1.lastName },
        member2: { id: member2.id, firstName: member2.firstName, lastName: member2.lastName, parentCount: parentCount(member2) },
        relationIdsBetween: existingIds,
      },
    }
  },
  steps: [
    {
      name: 'create_relation',
      run: (payload, api) => api.call('POST', '/relations', {
        type: payload.type,
        member1Id: payload.member1Id,
        member2Id: payload.member2Id,
        startedAt: payload.startedAt || null,
        endedAt: payload.endedAt || null,
      }),
    },
  ],
})
