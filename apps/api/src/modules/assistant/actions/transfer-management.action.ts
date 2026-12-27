import type { MemberDto } from '../../members/contracts/members.contract'
import { z } from 'zod'
import { AssistantActionStepError, defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'
import { fullName, getMember } from './action-helpers'

const transferManagementPayloadSchema = z.strictObject({
  memberId: z.uuid(),
  newManagerId: z.uuid(),
})

export type TransferManagementPayload = z.infer<typeof transferManagementPayloadSchema>

/**
 * Gives the management of a profile without an account to a member who has one. The account id
 * sent as `createdBy` is read from the API in the step, never taken from the payload.
 */
export const transferManagementAction = defineAssistantAction<TransferManagementPayload>({
  tool: {
    name: 'transfer_management',
    description: 'Proposes to give the management of a profile that has no account to another member who has an account. The user sees a card and must confirm it. Only the current manager can do it, and they can no longer edit the profile afterwards: say so to the user.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of the member whose profile is managed' },
        newManagerId: { type: 'string', description: 'Member id of the new manager, who must have an account' },
      },
      required: ['memberId', 'newManagerId'],
      additionalProperties: false,
    },
  },
  payloadSchema: transferManagementPayloadSchema,
  async prepare(payload, api) {
    if (payload.memberId === payload.newManagerId) {
      throw new AssistantToolError('A member cannot manage their own profile without an account. Choose another member.')
    }
    const [member, manager] = await Promise.all([getMember(api, payload.memberId), getMember(api, payload.newManagerId)])
    if (member.authUser) {
      throw new AssistantToolError(`${fullName(member)} has an account, so they manage their profile themselves: it cannot be transferred.`)
    }
    if (!manager.authUser) {
      throw new AssistantToolError(`${fullName(manager)} has no account, so they cannot manage a profile. Choose a member who has an account.`)
    }
    if (member.createdBy === manager.authUser.id) {
      throw new AssistantToolError(`${fullName(manager)} already manages the profile of ${fullName(member)}.`)
    }
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'member', newValue: fullName(member) },
          { name: 'manager', newValue: fullName(manager) },
        ],
        alsoDeleted: [],
      },
      snapshot: {
        member: { id: member.id, firstName: member.firstName, lastName: member.lastName, createdBy: member.createdBy ?? null },
        manager: { id: manager.id, firstName: manager.firstName, lastName: manager.lastName, authUserId: manager.authUser.id },
      },
    }
  },
  steps: [
    {
      name: 'transfer_management',
      run: async (payload, api) => {
        const manager = await api.call('GET', `/members/${encodeURIComponent(payload.newManagerId)}`) as MemberDto
        if (!manager.authUser) {
          throw new AssistantActionStepError('MANAGER_HAS_NO_ACCOUNT')
        }
        return api.call('PATCH', `/members/${payload.memberId}`, { createdBy: manager.authUser.id })
      },
    },
  ],
})
