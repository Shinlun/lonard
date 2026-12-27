import type { MemberDto } from '../../members/contracts/members.contract'
import type { AssistantActionApi } from '../assistant-actions'
import { z } from 'zod'
import { MemberGender } from '../../members/members.entity'
import { RelationType } from '../../relations/relations.entity'
import { AssistantActionLinkType } from '../assistant-action.entity'
import { AssistantActionStepError, defineAssistantAction } from '../assistant-actions'
import { AssistantToolError } from '../assistant-tools'

const MAX_PARENTS = 2

const optionalText = z.string().trim().min(1).nullable()

/**
 * Same fields as `createMemberSchema`, without `authUser` (accounts are created in the app) and
 * with the manager chosen among the parents: management is transferred by its own step.
 */
const createMemberPayloadSchema = z.strictObject({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  gender: z.enum(MemberGender),
  birthDate: z.iso.date(),
  birthName: optionalText,
  nickname: optionalText,
  parentIds: z.array(z.uuid()).min(1).max(MAX_PARENTS).refine(ids => new Set(ids).size === ids.length, 'must not repeat a parent'),
  managerParentId: z.uuid().nullable(),
  email: z.email().nullable(),
  phoneNumber: optionalText,
  address: optionalText,
  zip: optionalText,
  city: optionalText,
  country: optionalText,
})

export type CreateMemberPayload = z.infer<typeof createMemberPayloadSchema>

/** Saved by a PATCH after the creation: `POST /members` ignores them. */
const CONTACT_FIELDS = ['email', 'phoneNumber', 'address', 'zip', 'city', 'country'] as const

const nullableString = (description: string) => ({ type: ['string', 'null'], description })

async function getParent(api: AssistantActionApi, id: string): Promise<MemberDto> {
  try {
    return await api.call('GET', `/members/${encodeURIComponent(id)}`) as MemberDto
  }
  catch {
    throw new AssistantToolError(`The parent ${id} does not exist or the user cannot see it. Find the parents with search_members.`)
  }
}

const fullName = (member: Pick<MemberDto, 'firstName' | 'lastName'>) => `${member.firstName} ${member.lastName}`

/**
 * Creates a member with their parents ("Maria and Bernardo just had a baby girl"). Steps: create
 * with the parent relations (the API also creates the birthday event), save the contact details,
 * then transfer the management to a parent with an account, last, since the user can no longer
 * edit the profile after it.
 */
export const createMemberAction = defineAssistantAction<CreateMemberPayload>({
  tool: {
    name: 'create_member',
    description: 'Proposes to create the profile of a new family member, with their parents. The user sees a card and must confirm it: nothing is created before. Find the parents with search_members first and ask the user when a name matches several members. Ask for any missing first name, last name, birth date, gender (unless obvious, as with "a baby girl") and who manages the profile. The birthday event is created with the profile: never add another one.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        gender: { type: 'string', enum: Object.values(MemberGender) },
        birthDate: { type: 'string', description: 'Birth date, YYYY-MM-DD' },
        birthName: nullableString('Birth name, if different from the last name'),
        nickname: nullableString('Nickname, if given by the user'),
        parentIds: { type: 'array', items: { type: 'string' }, description: `Member ids of the parents (1 or ${MAX_PARENTS}), from search_members` },
        managerParentId: nullableString('Member id of the parent, with an account, who will manage the profile. null: the user keeps managing it'),
        email: nullableString('Contact email of the profile (not an account)'),
        phoneNumber: nullableString('Phone number'),
        address: nullableString('Street address'),
        zip: nullableString('Postal code'),
        city: nullableString('City'),
        country: nullableString('Country'),
      },
      required: ['firstName', 'lastName', 'gender', 'birthDate', 'birthName', 'nickname', 'parentIds', 'managerParentId', 'email', 'phoneNumber', 'address', 'zip', 'city', 'country'],
      additionalProperties: false,
    },
  },
  payloadSchema: createMemberPayloadSchema,
  async prepare(payload, api) {
    const parents = await Promise.all(payload.parentIds.map(id => getParent(api, id)))
    let manager: MemberDto | undefined
    if (payload.managerParentId) {
      manager = parents.find(({ id }) => id === payload.managerParentId)
      if (!manager) {
        throw new AssistantToolError('The profile can only be managed by the user or by one of its parents: managerParentId must be one of parentIds, or null.')
      }
      if (!manager.authUser) {
        throw new AssistantToolError(`${fullName(manager)} has no account, so they cannot manage the profile. Ask the user whether they keep managing it, or which parent with an account should.`)
      }
    }
    const optionalFields = (['birthName', 'nickname', ...CONTACT_FIELDS] as const)
      .filter(name => payload[name] !== null)
      .map(name => ({ name, newValue: payload[name] }))
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'firstName', newValue: payload.firstName },
          { name: 'lastName', newValue: payload.lastName },
          { name: 'gender', newValue: payload.gender },
          { name: 'birthDate', newValue: payload.birthDate },
          { name: 'parents', newValue: parents.map(fullName).join(', ') },
          ...optionalFields,
          { name: 'manager', newValue: manager ? fullName(manager) : null },
        ],
        alsoDeleted: [],
      },
      // The parents shown on the card, and the account management goes to
      snapshot: parents.map(parent => ({ id: parent.id, firstName: parent.firstName, lastName: parent.lastName, authUserId: parent.authUser?.id ?? null })),
    }
  },
  steps: [
    {
      name: 'create_member',
      run: (payload, api) => api.call('POST', '/members', {
        firstName: payload.firstName,
        lastName: payload.lastName,
        gender: payload.gender,
        birthDate: payload.birthDate,
        ...(payload.birthName ? { birthName: payload.birthName } : {}),
        ...(payload.nickname ? { nickname: payload.nickname } : {}),
        relations: payload.parentIds.map(memberId => ({ type: RelationType.PARENT, memberId })),
      }),
      link: output => ({ type: AssistantActionLinkType.MEMBER, id: (output as MemberDto).id }),
    },
    {
      name: 'save_contact_details',
      // Without the birth date: the creation already made the birthday event
      run: async (payload, api, outputs) => {
        const contact = Object.fromEntries(CONTACT_FIELDS.filter(name => payload[name] !== null).map(name => [name, payload[name]]))
        if (!Object.keys(contact).length) {
          return null
        }
        return api.call('PATCH', `/members/${(outputs.create_member as MemberDto).id}`, contact)
      },
    },
    {
      name: 'transfer_management',
      // The account id is read from the API, never from the payload
      run: async (payload, api, outputs) => {
        if (!payload.managerParentId) {
          return null
        }
        const manager = await api.call('GET', `/members/${encodeURIComponent(payload.managerParentId)}`) as MemberDto
        if (!manager.authUser) {
          throw new AssistantActionStepError('MANAGER_HAS_NO_ACCOUNT')
        }
        return api.call('PATCH', `/members/${(outputs.create_member as MemberDto).id}`, { createdBy: manager.authUser.id })
      },
    },
  ],
})
