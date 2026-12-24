import type { BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { createMemberAction } from '../actions/create-member.action'
import { ASSISTANT_ACTION_DEFINITIONS } from '../assistant-action-definitions'
import { AssistantActionStatus, AssistantActionStepStatus } from '../assistant-action.entity'
import { AssistantActionService } from '../assistant-action.service'
import { createActionStore } from './assistant-action.fixtures'
import { BABY_ID, BERNARDO, createMemberInput, MARIA, mockFamilyApi } from './create-member.fixtures'

const USER_ID = 'user-1'
const SESSION = { cookie: 'better-auth.session_token=abc' }
const NOW = new Date('2026-03-15T12:00:00Z')
const toolUse = (input: object) => ({ type: 'tool_use', id: 'call-1', name: 'create_member', input }) as BetaToolUseBlock

describe('create_member action', () => {
  let store: ReturnType<typeof createActionStore>
  let api: ReturnType<typeof mockFamilyApi>
  let service: AssistantActionService
  const writes = () => api.request.mock.calls.filter(([method]) => method !== 'GET').map(([method, path, , body]) => [method, path, body])

  async function proposeAndConfirm(input: object) {
    const { results, action } = await service.propose(USER_ID, [toolUse(input)], SESSION, NOW)
    if (!action) {
      throw new Error(`Not proposed: ${JSON.stringify(results)}`)
    }
    expect(writes()).toEqual([])
    return service.execute(await service.claim(USER_ID, action.id, NOW), SESSION)
  }

  async function refused(input: object) {
    const { results, action } = await service.propose(USER_ID, [toolUse(input)], SESSION, NOW)
    expect(action).toBeUndefined()
    expect(store.rows).toEqual([])
    expect(writes()).toEqual([])
    return results[0]
  }

  beforeEach(() => {
    store = createActionStore()
    api = mockFamilyApi()
    service = new AssistantActionService(store.em as never, [createMemberAction], api.request)
  })

  it('is offered to the model', () => {
    expect(ASSISTANT_ACTION_DEFINITIONS.map(({ tool }) => tool.name)).toContain('create_member')
  })

  it('shows the new member, the parents and the manager on the card', async () => {
    const { action } = await service.propose(USER_ID, [toolUse(createMemberInput({ city: 'Lyon' }))], SESSION, NOW)

    expect(action?.card.fields).toEqual([
      { name: 'firstName', newValue: 'Lucia' },
      { name: 'lastName', newValue: 'Rossi' },
      { name: 'gender', newValue: 'female' },
      { name: 'birthDate', newValue: '2026-03-14' },
      { name: 'parents', newValue: 'Maria Rossi, Bernardo Rossi' },
      { name: 'city', newValue: 'Lyon' },
      { name: 'manager', newValue: 'Maria Rossi' },
    ])
  })

  it('creates with both parents, saves the contact details, then transfers management to the parent', async () => {
    const result = await proposeAndConfirm(createMemberInput({ email: 'lucia@example.com', city: 'Lyon' }))

    expect(result.status).toBe(AssistantActionStatus.DONE)
    // The card offers to open the created profile
    expect(result.steps[0]).toEqual({ name: 'create_member', status: AssistantActionStepStatus.DONE, link: { type: 'member', id: BABY_ID } })
    expect(result.steps.slice(1).every(step => !step.link)).toBe(true)
    expect(writes()).toEqual([
      // No createdBy: the API sets it to the user, who can then edit the profile
      ['POST', '/members', {
        firstName: 'Lucia',
        lastName: 'Rossi',
        gender: 'female',
        birthDate: '2026-03-14',
        relations: [{ type: 'parent', memberId: MARIA.id }, { type: 'parent', memberId: BERNARDO.id }],
      }],
      // Without the birth date: the creation already made the birthday event
      ['PATCH', `/members/${BABY_ID}`, { email: 'lucia@example.com', city: 'Lyon' }],
      // Last, with the account id read from the API
      ['PATCH', `/members/${BABY_ID}`, { createdBy: MARIA.authUser.id }],
    ])
  })

  it('skips the optional steps when there is nothing to save and the user keeps the management', async () => {
    const result = await proposeAndConfirm(createMemberInput({ managerParentId: null }))

    expect(result.status).toBe(AssistantActionStatus.DONE)
    expect(result.card.fields.at(-1)).toEqual({ name: 'manager', newValue: null })
    expect(writes()).toEqual([['POST', '/members', expect.any(Object)]])
  })

  it('reports a failed creation, without running the next steps', async () => {
    api.failCreate()
    const result = await proposeAndConfirm(createMemberInput())

    expect(result.status).toBe(AssistantActionStatus.FAILED)
    expect(result.steps).toEqual([
      { name: 'create_member', status: AssistantActionStepStatus.FAILED, error: 'FORBIDDEN' },
      { name: 'save_contact_details', status: AssistantActionStepStatus.NOT_RUN },
      { name: 'transfer_management', status: AssistantActionStepStatus.NOT_RUN },
    ])
  })

  it('refuses to transfer the management to a parent without an account', async () => {
    const result = await refused(createMemberInput({ managerParentId: BERNARDO.id }))
    expect(result.content).toMatch(/Bernardo Rossi has no account/)
  })

  it('refuses to transfer the management to someone who is not a parent', async () => {
    const result = await refused(createMemberInput({ parentIds: [BERNARDO.id] }))
    expect(result.content).toMatch(/managed by the user or by one of its parents/)
  })

  it('refuses a parent the user cannot see', async () => {
    const result = await refused(createMemberInput({ parentIds: [MARIA.id, '00000000-0000-4000-8000-0000000000ff'] }))
    expect(result.content).toMatch(/does not exist or the user cannot see it/)
  })

  it.each([
    ['an account', { authUser: { email: 'lucia@example.com' } }, /cannot be set by the assistant/],
    ['an admin role', { role: 'admin' }, /cannot be set by the assistant/],
    ['a free manager', { createdBy: MARIA.authUser.id }, /cannot be set by the assistant/],
    ['a death date', { deathDate: '2026-03-14' }, /Invalid input/],
    ['a missing birth date', { birthDate: undefined }, /Invalid input: birthDate/],
    ['an empty first name', { firstName: ' ' }, /Invalid input: firstName/],
    ['no parent', { parentIds: [], managerParentId: null }, /Invalid input: parentIds/],
    ['the same parent twice', { parentIds: [MARIA.id, MARIA.id] }, /Invalid input: parentIds/],
  ])('refuses %s', async (_name, input, message) => {
    const result = await refused(createMemberInput(input))
    expect(result).toEqual(expect.objectContaining({ is_error: true, content: expect.stringMatching(message) }))
  })

  it('runs nothing when a parent changed since the card was shown', async () => {
    const { action } = await service.propose(USER_ID, [toolUse(createMemberInput())], SESSION, NOW)
    api.renameMaria('Mariana')
    const result = await service.execute(await service.claim(USER_ID, action!.id, NOW), SESSION)

    expect(result.status).toBe(AssistantActionStatus.FAILED)
    expect(writes()).toEqual([])
  })
})
