import type { UserPreferencesDto } from '../../auth/contracts/auth.contract'
import type { EventDto } from '../../events/contracts/events.contract'
import type { MemberDto } from '../../members/contracts/members.contract'
import type { RelationDto } from '../../relations/contracts/relations.contract'
import type { AssistantActionApi } from '../assistant-actions'
import { z } from 'zod'
import { RelationType } from '../../relations/relations.entity'
import { AssistantToolError } from '../assistant-tools'

/*
 * Shared by the edit and delete actions. Their tool schemas use no `['string', 'null']` unions:
 * strict tools have a limit on union-typed parameters across the whole tool list. An empty
 * string clears a field instead.
 */

export const fullName = (member: { firstName: string | null, lastName: string | null }) => [member.firstName, member.lastName].filter(Boolean).join(' ')

/** A date or date-time of the API (ISO string in JSON), as `YYYY-MM-DD`. */
export const toDay = (value: Date | string | null | undefined) => value ? new Date(value).toISOString().slice(0, 10) : null

export const isoDay = z.iso.date()

export async function getMember(api: AssistantActionApi, id: string): Promise<MemberDto> {
  try {
    return await api.call('GET', `/members/${encodeURIComponent(id)}`) as MemberDto
  }
  catch {
    throw new AssistantToolError(`The member ${id} does not exist or the user cannot see it. Find members with search_members.`)
  }
}

export async function getEvent(api: AssistantActionApi, id: string): Promise<EventDto> {
  try {
    return await api.call('GET', `/events/${encodeURIComponent(id)}`) as EventDto
  }
  catch {
    throw new AssistantToolError(`The event ${id} does not exist or the user cannot see it. Find events with list_events.`)
  }
}

/** The preferences of the session user. Their `userId` is the only one the preference actions use. */
export async function getOwnPreferences(api: AssistantActionApi): Promise<UserPreferencesDto> {
  return await api.call('GET', '/users/me/preferences') as UserPreferencesDto
}

/** The relation `relationId` of a member, read with the user's session. */
export async function getRelation(api: AssistantActionApi, memberId: string, relationId: string): Promise<RelationDto> {
  const member = await getMember(api, memberId)
  const relation = member.relations.find(({ id }) => id === relationId)
  if (!relation) {
    throw new AssistantToolError(`The member ${fullName(member)} has no relation ${relationId}. Read the relation ids with get_member.`)
  }
  return relation
}

/** "Maria Rossi is the parent of Lucia Rossi", "Maria Rossi and Bernardo Rossi (spouse)" */
export function describeRelation(relation: Pick<RelationDto, 'type' | 'member1' | 'member2'>): string {
  return relation.type === RelationType.PARENT
    ? `${fullName(relation.member1)} is the parent of ${fullName(relation.member2)}`
    : `${fullName(relation.member1)} and ${fullName(relation.member2)} (${relation.type})`
}

/** A spouse relation has a yearly anniversary event while it has a start date and no end date. */
export function hasAnniversary(relation: { type: RelationType, startedAt?: Date | string | null, endedAt?: Date | string | null }) {
  return relation.type === RelationType.SPOUSE && !!relation.startedAt && !relation.endedAt
}

/** The relation fields compared on confirmation, as stored in jsonb. */
export function relationSnapshot(relation: RelationDto) {
  return {
    id: relation.id,
    type: relation.type,
    startedAt: toDay(relation.startedAt),
    endedAt: toDay(relation.endedAt),
    member1: { id: relation.member1.id, firstName: relation.member1.firstName, lastName: relation.member1.lastName },
    member2: { id: relation.member2.id, firstName: relation.member2.firstName, lastName: relation.member2.lastName },
  }
}

/** How the value of one editable field is checked, sent to the API and shown on the card. */
export interface EditableField {
  /** Returns an error message for an invalid value */
  validate: (value: string) => string | undefined
  /** The value of the PATCH body */
  toApi: (value: string) => unknown
}

export function textField(isRequired = false): EditableField {
  return {
    validate: value => isRequired && !value.trim() ? 'cannot be empty' : undefined,
    toApi: value => value.trim() || null,
  }
}

export function dayField(isRequired = false): EditableField {
  return {
    validate: (value) => {
      if (!value) {
        return isRequired ? 'cannot be empty' : undefined
      }
      return isoDay.safeParse(value).success ? undefined : 'must be a date YYYY-MM-DD, or "" to clear it'
    },
    toApi: value => value || null,
  }
}

export function enumField(values: readonly string[]): EditableField {
  return {
    validate: value => values.includes(value) ? undefined : `must be one of ${values.join(', ')}`,
    toApi: value => value,
  }
}

export const booleanField: EditableField = {
  validate: value => value === 'true' || value === 'false' ? undefined : 'must be "true" or "false"',
  toApi: value => value === 'true',
}

/**
 * The `changes` of an edit: each field at most once, each value valid for its field. The values
 * stay strings in the stored payload; `toPatchBody` converts them.
 */
export function changesSchema<Field extends string>(fields: Record<Field, EditableField>) {
  const names = Object.keys(fields) as [Field, ...Field[]]
  return z.array(z.strictObject({ field: z.enum(names), value: z.string() }))
    .min(1)
    .superRefine((changes, context) => {
      const seen = new Set<string>()
      changes.forEach(({ field, value }, index) => {
        if (seen.has(field)) {
          context.addIssue({ code: 'custom', path: [index, 'field'], message: `${field} is changed twice` })
        }
        seen.add(field)
        const error = fields[field].validate(value)
        if (error) {
          context.addIssue({ code: 'custom', path: [index, 'value'], message: `${field} ${error}` })
        }
      })
    })
}

export function toPatchBody<Field extends string>(fields: Record<Field, EditableField>, changes: { field: Field, value: string }[]): Record<string, unknown> {
  return Object.fromEntries(changes.map(({ field, value }) => [field, fields[field].toApi(value)]))
}

/** The JSON schema of `changes` in a tool definition. */
export function changesToolSchema(fields: readonly string[], valueDescription: string) {
  return {
    type: 'array',
    description: 'Only the fields that change, each once',
    items: {
      type: 'object',
      properties: {
        field: { type: 'string', enum: [...fields] },
        value: { type: 'string', description: valueDescription },
      },
      required: ['field', 'value'],
      additionalProperties: false,
    },
  }
}

/** A card value: `null` for an empty value. */
export function cardValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  return String(value)
}

/** An event date: `YYYY-MM-DD` for a whole day, or an ISO date-time with its UTC offset. */
export const eventDate = z.union([isoDay, z.iso.datetime({ offset: true })])

export const EVENT_RECURRENCES = ['none', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const

/** The recurrence of the API for a tool value: `none` is a one-off event. */
export const toRecurrence = (value: string) => value === 'none' ? null : { freq: value }

/** The event fields compared on confirmation and shown on the cards. */
export function eventSnapshot(event: EventDto) {
  return {
    id: event.id,
    type: event.type,
    title: event.title,
    description: event.description || null,
    startDate: new Date(event.startDate).toISOString(),
    endDate: new Date(event.endDate).toISOString(),
    allDay: event.allDay,
    recurrence: event.recurrence?.freq ?? 'none',
    public: event.public,
    createdBy: event.createdBy.id,
  }
}

/** The start or end of an event, as shown on a card. */
export const eventCardDate = (value: Date | string, allDay: boolean) => allDay ? toDay(value) : new Date(value).toISOString()
