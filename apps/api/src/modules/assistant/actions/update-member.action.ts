import type { MemberDto } from '../../members/contracts/members.contract'
import type { EditableField } from './action-helpers'
import { z } from 'zod'
import { MemberGender } from '../../members/members.entity'
import { defineAssistantAction } from '../assistant-actions'
import { cardValue, changesSchema, changesToolSchema, dayField, enumField, fullName, getMember, textField, toDay, toPatchBody } from './action-helpers'

/**
 * The profile fields the assistant may change. Not the account (`authUser`), its role or the
 * manager (`createdBy`, see `transfer_management`).
 */
const MEMBER_FIELDS = {
  firstName: textField(true),
  lastName: textField(true),
  birthName: textField(),
  nickname: textField(),
  gender: enumField(Object.values(MemberGender)),
  birthDate: dayField(),
  deathDate: dayField(),
  email: {
    validate: value => !value || z.email().safeParse(value).success ? undefined : 'must be an email address, or "" to clear it',
    toApi: value => value.trim() || null,
  },
  phoneNumber: textField(),
  address: textField(),
  zip: textField(),
  city: textField(),
  country: textField(),
} satisfies Record<string, EditableField>

type MemberField = keyof typeof MEMBER_FIELDS

const DATE_FIELDS: MemberField[] = ['birthDate', 'deathDate']

const updateMemberPayloadSchema = z.strictObject({
  memberId: z.uuid(),
  changes: changesSchema(MEMBER_FIELDS),
})

export type UpdateMemberPayload = z.infer<typeof updateMemberPayloadSchema>

const currentValue = (member: MemberDto, field: MemberField) => DATE_FIELDS.includes(field) ? toDay(member[field] as string | null) : cardValue(member[field])

/** Edits the profile fields of a member. The API moves, creates or deletes the birthday event with the birth date. */
export const updateMemberAction = defineAssistantAction<UpdateMemberPayload>({
  tool: {
    name: 'update_member',
    description: 'Proposes to change profile fields of a member (names, gender, birth or death date, contact details). The user sees a card with the old and new values and must confirm it. Read the member with get_member first. Only the user who manages the profile can change it. Accounts, account emails, roles and who manages the profile are not changed here.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        memberId: { type: 'string', description: 'Id of the member, from search_members' },
        changes: changesToolSchema(Object.keys(MEMBER_FIELDS), `New value. Dates as YYYY-MM-DD, gender one of ${Object.values(MemberGender).join(', ')}. "" clears the field (not allowed for firstName, lastName and gender)`),
      },
      required: ['memberId', 'changes'],
      additionalProperties: false,
    },
  },
  payloadSchema: updateMemberPayloadSchema,
  async prepare(payload, api) {
    const member = await getMember(api, payload.memberId)
    const removesBirthday = payload.changes.some(({ field, value }) => field === 'birthDate' && !value) && !!member.birthDate
    return {
      card: {
        isDestructive: false,
        fields: [
          { name: 'member', newValue: fullName(member) },
          ...payload.changes.map(({ field, value }) => ({ name: field, oldValue: currentValue(member, field), newValue: cardValue(value.trim()) })),
        ],
        alsoDeleted: removesBirthday ? [`The birthday event of ${fullName(member)}`] : [],
      },
      // The old values shown on the card
      snapshot: { id: member.id, values: Object.fromEntries(payload.changes.map(({ field }) => [field, currentValue(member, field)])) },
    }
  },
  steps: [
    {
      name: 'update_member',
      run: (payload, api) => api.call('PATCH', `/members/${payload.memberId}`, toPatchBody(MEMBER_FIELDS, payload.changes)),
    },
  ],
})
