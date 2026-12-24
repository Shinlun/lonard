import { z } from 'zod'
import { defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { describeRelation, fullName, getMember, hasAnniversary, relationSnapshot, toDay } from './action-helpers'

const deleteMemberPayloadSchema = z.strictObject({
  memberId: z.uuid(),
})

export type DeleteMemberPayload = z.infer<typeof deleteMemberPayloadSchema>

/**
 * Deletes a profile without an account. A profile with an account is refused: deleting it also
 * deletes the account, its sessions and its events, which is done from the profile page.
 *
 * The database deletes the relations and the events created by the member (birthday, and the
 * anniversaries of the spouse relations where the member is `member1`). The anniversary created
 * by the other spouse stays, without its relation: the app does the same.
 */
export const deleteMemberAction = defineAssistantAction<DeleteMemberPayload>({
  tool: {
    name: 'delete_member',
    description: 'Proposes to delete the profile of a member who has no account, with their family links, birthday and anniversaries. The user sees a card listing everything deleted and must confirm it. Only the user who manages the profile can delete it. A member with an account cannot be deleted by the assistant.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of the member, from search_members' },
      },
      required: ['memberId'],
      additionalProperties: false,
    },
  },
  payloadSchema: deleteMemberPayloadSchema,
  async prepare(payload, api) {
    const member = await getMember(api, payload.memberId)
    if (member.authUser) {
      throw new AssistantToolError(`${fullName(member)} has an account. Deleting the profile would also delete the account, its sessions and its events, so the assistant cannot do it. Whoever manages the profile, or an administrator, can delete it from ${fullName(member)}'s profile page.`)
    }
    const relations = [...member.relations].sort((relation1, relation2) => relation1.id.localeCompare(relation2.id))
    return {
      card: {
        isDestructive: true,
        fields: [
          { name: 'member', oldValue: fullName(member), newValue: null },
          { name: 'birthDate', oldValue: toDay(member.birthDate), newValue: null },
        ],
        alsoDeleted: [
          ...relations.map(describeRelation),
          ...(member.birthDate ? [`The birthday event of ${fullName(member)}`] : []),
          ...relations.filter(relation => hasAnniversary(relation) && relation.member1.id === member.id).map(relation => `The wedding anniversary event of ${fullName(relation.member1)} and ${fullName(relation.member2)}`),
        ],
      },
      snapshot: {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        birthDate: toDay(member.birthDate),
        hasAccount: false,
        relations: relations.map(relationSnapshot),
      },
    }
  },
  steps: [
    {
      name: 'delete_member',
      run: (payload, api) => api.call('DELETE', `/members/${payload.memberId}`),
    },
  ],
})
