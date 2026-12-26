import type { BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { ApiMethod, ApiRequest } from '../assistant-tools'

export const ANNA = { id: '00000000-0000-4000-8000-0000000000d1', firstName: 'Anna', lastName: 'Weber', gender: 'female', birthDate: '1960-05-02T00:00:00.000Z', authUser: { id: 'user-anna' } }
export const PAUL = { id: '00000000-0000-4000-8000-0000000000d2', firstName: 'Paul', lastName: 'Weber', gender: 'male', birthDate: '1958-11-20T00:00:00.000Z', createdBy: 'user-anna' }
export const TOM = { id: '00000000-0000-4000-8000-0000000000d3', firstName: 'Tom', lastName: 'Weber', gender: 'male', birthDate: '1990-01-15T00:00:00.000Z', createdBy: 'user-anna', city: 'Lyon' }
export const NINA = { id: '00000000-0000-4000-8000-0000000000d4', firstName: 'Nina', lastName: 'Klein', gender: 'female', birthDate: null, authUser: { id: 'user-nina' } }

export const WEDDING_ID = '00000000-0000-4000-8000-0000000000e1'
export const ANNA_TOM_ID = '00000000-0000-4000-8000-0000000000e2'
export const PAUL_TOM_ID = '00000000-0000-4000-8000-0000000000e3'

export const PICNIC_ID = '00000000-0000-4000-8000-0000000000f1'
export const BIRTHDAY_ID = '00000000-0000-4000-8000-0000000000f2'

export const USER_ID = 'user-anna'
export const SESSION = { cookie: 'better-auth.session_token=abc' }
export const NOW = new Date('2026-03-15T12:00:00Z')

export const toolUse = (name: string, input: object) => ({ type: 'tool_use', id: 'call-1', name, input }) as BetaToolUseBlock

export interface StoredRelation { id: string, type: string, member1Id: string, member2Id: string, startedAt: string | null, endedAt: string | null }

/**
 * The members, relations and events routes, in memory, for Anna (the user, with an account),
 * her husband Paul and their son Tom (profiles she manages) and Nina (another account).
 * `deny` makes a route answer like `AuthGuard` for a user without the right.
 */
export function mockFamilyApi() {
  const members = new Map<string, Record<string, unknown>>([ANNA, PAUL, TOM, NINA].map(member => [member.id, { ...member }]))
  const relations = new Map<string, StoredRelation>([
    { id: WEDDING_ID, type: 'spouse', member1Id: ANNA.id, member2Id: PAUL.id, startedAt: '1985-06-01T00:00:00.000Z', endedAt: null },
    { id: ANNA_TOM_ID, type: 'parent', member1Id: ANNA.id, member2Id: TOM.id, startedAt: null, endedAt: null },
    { id: PAUL_TOM_ID, type: 'parent', member1Id: PAUL.id, member2Id: TOM.id, startedAt: null, endedAt: null },
  ].map(relation => [relation.id, relation]))
  const person = (id: string) => {
    const { firstName, lastName } = members.get(id) as { firstName: string, lastName: string }
    return { id, firstName, lastName }
  }
  const events = new Map<string, Record<string, unknown>>([
    [PICNIC_ID, { id: PICNIC_ID, type: 'EVENT', title: 'Picnic', description: null, startDate: '2026-06-14T10:00:00.000Z', endDate: '2026-06-14T16:00:00.000Z', allDay: false, recurrence: null, public: true, createdBy: person(ANNA.id), guests: [], post: null }],
    [BIRTHDAY_ID, { id: BIRTHDAY_ID, type: 'BIRTHDAY', title: 'Tom Weber', description: null, startDate: TOM.birthDate, endDate: TOM.birthDate, allDay: true, recurrence: { freq: 'YEARLY' }, public: true, createdBy: person(TOM.id), guests: [], post: null }],
  ])
  const denied: string[] = []

  const toRelationDto = (relation: StoredRelation) => ({ id: relation.id, type: relation.type, startedAt: relation.startedAt, endedAt: relation.endedAt, member1: person(relation.member1Id), member2: person(relation.member2Id) })
  const getMember = (id: string) => {
    const member = members.get(id)
    return member && {
      ...member,
      relations: [...relations.values()].filter(({ member1Id, member2Id }) => member1Id === id || member2Id === id).map(toRelationDto),
    }
  }

  const request = jest.fn<ReturnType<ApiRequest>, Parameters<ApiRequest>>(async (method, path, _session, body) => {
    if (denied.includes(`${method} ${path}`)) {
      return { status: 401, body: { message: 'Unauthorized' } }
    }
    const [, resource, id] = path.split('/')
    const notFound = { status: 404, body: { message: 'Not found' } }
    if (resource === 'members') {
      const member = getMember(id)
      if (!member) {
        return notFound
      }
      if (method === 'GET') {
        return { status: 200, body: member }
      }
      if (method === 'PATCH') {
        members.set(id, { ...members.get(id), ...(body as object) })
        return { status: 200, body: getMember(id) }
      }
      if (method === 'DELETE') {
        members.delete(id)
        return { status: 200, body: undefined }
      }
    }
    if (resource === 'relations') {
      if (method === 'POST') {
        const relation = { id: '00000000-0000-4000-8000-0000000000e9', ...(body as Omit<StoredRelation, 'id'>) }
        relations.set(relation.id, relation)
        return { status: 201, body: toRelationDto(relation) }
      }
      const relation = relations.get(id)
      if (!relation) {
        return notFound
      }
      if (method === 'PATCH') {
        relations.set(id, { ...relation, ...(body as object) })
        return { status: 200, body: toRelationDto(relations.get(id)!) }
      }
      if (method === 'DELETE') {
        relations.delete(id)
        return { status: 200, body: undefined }
      }
    }
    if (resource === 'events') {
      if (method === 'POST') {
        return { status: 201, body: { id: '00000000-0000-4000-8000-0000000000f9', ...(body as object) } }
      }
      const event = events.get(id)
      if (!event) {
        return notFound
      }
      if (method === 'GET') {
        return { status: 200, body: event }
      }
      if (method === 'PATCH') {
        events.set(id, { ...event, ...(body as object) })
        return { status: 200, body: events.get(id) }
      }
      if (method === 'DELETE') {
        events.delete(id)
        return { status: 200, body: undefined }
      }
    }
    return notFound
  })

  return {
    request,
    /** The write calls, in order */
    writes: () => request.mock.calls.filter(([method]) => method !== 'GET').map(([method, path, , body]) => [method, path, body]),
    deny: (method: ApiMethod, path: string) => {
      denied.push(`${method} ${path}`)
    },
    setMember: (id: string, data: Record<string, unknown>) => {
      members.set(id, { ...members.get(id), ...data })
    },
    setRelation: (id: string, data: Partial<StoredRelation>) => {
      relations.set(id, { ...relations.get(id)!, ...data })
    },
    setEvent: (id: string, data: Record<string, unknown>) => {
      events.set(id, { ...events.get(id), ...data })
    },
  }
}
