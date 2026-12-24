import { ApiRequest } from '../assistant-tools'

export const MARIA = { id: '00000000-0000-4000-8000-0000000000c1', firstName: 'Maria', lastName: 'Rossi', authUser: { id: 'user-maria' } }
export const BERNARDO = { id: '00000000-0000-4000-8000-0000000000c2', firstName: 'Bernardo', lastName: 'Rossi' }
export const BABY_ID = '00000000-0000-4000-8000-0000000000c3'

/** The input of a `create_member` call for Maria and Bernardo's baby girl, managed by Maria. */
export function createMemberInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    firstName: 'Lucia',
    lastName: 'Rossi',
    gender: 'female',
    birthDate: '2026-03-14',
    birthName: null,
    nickname: null,
    parentIds: [MARIA.id, BERNARDO.id],
    managerParentId: MARIA.id,
    email: null,
    phoneNumber: null,
    address: null,
    zip: null,
    city: null,
    country: null,
    ...overrides,
  }
}

/** The members routes, with Maria (who has an account) and Bernardo (who has none). */
export function mockFamilyApi() {
  const members = new Map<string, object>([[MARIA.id, { ...MARIA }], [BERNARDO.id, { ...BERNARDO }]])
  let isCreateForbidden = false
  const request = jest.fn<ReturnType<ApiRequest>, Parameters<ApiRequest>>(async (method, path, _session, body) => {
    if (method === 'GET' && path.startsWith('/members/search')) {
      return { status: 200, body: { data: [...members.values()], meta: { hasMore: false } } }
    }
    if (method === 'GET') {
      const member = members.get(path.split('/').at(-1)!)
      return member ? { status: 200, body: member } : { status: 404, body: { message: 'Member not found' } }
    }
    if (method === 'POST' && path === '/members') {
      return isCreateForbidden ? { status: 403, body: { message: 'FORBIDDEN' } } : { status: 201, body: { id: BABY_ID, ...(body as object) } }
    }
    if (method === 'PATCH' && path === `/members/${BABY_ID}`) {
      return { status: 200, body: { id: BABY_ID, ...(body as object) } }
    }
    return { status: 404, body: { message: 'Not found' } }
  })
  return {
    request,
    failCreate: () => {
      isCreateForbidden = true
    },
    renameMaria: (firstName: string) => {
      members.set(MARIA.id, { ...MARIA, firstName })
    },
  }
}
