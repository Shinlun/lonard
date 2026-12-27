import type { BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { AssistantActionReason, AssistantActionStatus } from '../assistant-action.entity'
import { ACTION_EXPIRY_MINUTES, AssistantActionService, getOutcomeNote, PROPOSAL_SAVED_RESULT } from '../assistant-action.service'
import { ApiRequest } from '../assistant-tools'
import { createActionStore, looseAction, MEMBER_ID, renameMemberAction } from './assistant-action.fixtures'

const USER_ID = 'user-1'
const OTHER_USER_ID = 'user-2'
const SESSION = { cookie: 'better-auth.session_token=abc' }
const NOW = new Date('2026-03-15T12:00:00Z')
const toolUse = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input }) as BetaToolUseBlock
const rename = (id = 'call-1', firstName = 'Lucie') => toolUse(id, 'rename_member', { memberId: MEMBER_ID, firstName })

describe('assistantActionService', () => {
  let store: ReturnType<typeof createActionStore>
  let firstName: string
  const apiRequest = jest.fn<ReturnType<ApiRequest>, Parameters<ApiRequest>>()
  let service: AssistantActionService

  const createService = () => new AssistantActionService(store.em as never, [renameMemberAction, looseAction], apiRequest)
  const writes = () => apiRequest.mock.calls.filter(([method]) => method !== 'GET')

  async function proposeRename(userId = USER_ID, now = NOW) {
    const { action } = await service.propose(userId, [rename()], SESSION, now)
    return action!
  }

  beforeEach(() => {
    jest.clearAllMocks()
    store = createActionStore()
    firstName = 'Lucy'
    apiRequest.mockImplementation(async (method, path, _session, body) => {
      if (method === 'GET') {
        return { status: 200, body: { id: MEMBER_ID, firstName } }
      }
      if (method === 'PATCH') {
        return { status: 200, body: { id: MEMBER_ID, ...(body as object) } }
      }
      return { status: 201, body: { path } }
    })
    service = createService()
  })

  describe('proposals', () => {
    it('stores a pending proposal with a card built from the validated payload and the API data, without writing anything', async () => {
      const { results, action } = await service.propose(USER_ID, [rename()], SESSION, NOW)

      expect(results).toEqual([{ type: 'tool_result', tool_use_id: 'call-1', content: PROPOSAL_SAVED_RESULT }])
      expect(action).toEqual(expect.objectContaining({
        type: 'rename_member',
        status: AssistantActionStatus.PENDING,
        card: { isDestructive: false, fields: [{ name: 'firstName', oldValue: 'Lucy', newValue: 'Lucie' }], alsoDeleted: [] },
        steps: [],
        expiresAt: new Date(NOW.getTime() + ACTION_EXPIRY_MINUTES * 60_000),
      }))
      expect(store.rows).toEqual([expect.objectContaining({ user: USER_ID, toolUseId: 'call-1', payload: { memberId: MEMBER_ID, firstName: 'Lucie' }, snapshot: { firstName: 'Lucy' } })])
      // Read with the user's session, never written
      expect(apiRequest).toHaveBeenCalledWith('GET', `/members/${MEMBER_ID}`, SESSION, undefined)
      expect(writes()).toEqual([])
    })

    it.each([
      ['authUser', { authUser: { id: 'admin' } }],
      ['role', { role: 'admin' }],
      ['createdBy', { createdBy: 'someone' }],
      ['a nested role', { relations: [{ member: { role: 'admin' } }] }],
    ])('refuses a payload setting %s, even with a loose schema', async (_name, input) => {
      for (const name of ['rename_member', 'loose_action']) {
        const { results, action } = await service.propose(USER_ID, [toolUse('call-1', name, { memberId: MEMBER_ID, firstName: 'Lucie', ...input })], SESSION, NOW)
        expect(action).toBeUndefined()
        expect(results[0]).toEqual(expect.objectContaining({ is_error: true, content: expect.stringContaining('cannot be set by the assistant') }))
      }
      expect(store.rows).toEqual([])
      expect(apiRequest).not.toHaveBeenCalled()
    })

    it('refuses an invalid payload with a message the model can fix', async () => {
      const { results, action } = await service.propose(USER_ID, [toolUse('call-1', 'rename_member', { memberId: 'bob', firstName: '' })], SESSION, NOW)
      expect(action).toBeUndefined()
      expect(results[0]).toEqual(expect.objectContaining({ is_error: true, content: expect.stringMatching(/^Invalid input: memberId .*firstName/) }))
      expect(store.rows).toEqual([])
    })

    it('refuses a proposal whose data cannot be read', async () => {
      apiRequest.mockResolvedValueOnce({ status: 404, body: { message: 'Member not found' } })
      const { results } = await service.propose(USER_ID, [rename()], SESSION, NOW)
      expect(results[0]).toEqual(expect.objectContaining({ is_error: true }))
      expect(store.rows).toEqual([])
    })

    it('keeps one proposal per response', async () => {
      const { results } = await service.propose(USER_ID, [rename('call-1'), rename('call-2', 'Lou')], SESSION, NOW)
      expect(results[1]).toEqual(expect.objectContaining({ tool_use_id: 'call-2', is_error: true, content: expect.stringContaining('one change') }))
      expect(store.rows).toHaveLength(1)
    })

    it('replaces the pending card: one pending card at a time', async () => {
      const first = await proposeRename()
      const second = await proposeRename()
      expect(store.rows.find(({ id }) => id === first.id)).toEqual(expect.objectContaining({ status: AssistantActionStatus.CANCELLED, reason: AssistantActionReason.REPLACED, outcomeReportedAt: NOW }))
      expect(store.rows.find(({ id }) => id === second.id)?.status).toBe(AssistantActionStatus.PENDING)
    })
  })

  describe('confirmation', () => {
    it('runs the steps in order with the session of the confirming request', async () => {
      const proposed = await proposeRename()
      const action = await service.execute(await service.claim(USER_ID, proposed.id, NOW), SESSION)

      expect(action.status).toBe(AssistantActionStatus.DONE)
      expect(action.steps).toEqual([{ name: 'rename', status: 'done' }, { name: 'add_note', status: 'done' }])
      expect(writes()).toEqual([
        ['PATCH', `/members/${MEMBER_ID}`, SESSION, { firstName: 'Lucie' }],
        // Outputs of a step are given to the next ones
        ['POST', `/members/${MEMBER_ID}/notes`, SESSION, { renamedTo: 'Lucie' }],
      ])
      expect(store.rows[0]).toEqual(expect.objectContaining({ status: AssistantActionStatus.DONE, steps: action.steps }))
      // The model is told by the answer that follows, or with the next message
      expect(store.rows[0].outcomeReportedAt).toBeFalsy()
    })

    it('reports a partial failure accurately', async () => {
      const proposed = await proposeRename()
      apiRequest.mockImplementation(async (method) => {
        if (method === 'GET') {
          return { status: 200, body: { id: MEMBER_ID, firstName } }
        }
        return method === 'PATCH' ? { status: 200, body: { firstName: 'Lucie' } } : { status: 403, body: { message: 'FORBIDDEN' } }
      })
      const action = await service.execute(await service.claim(USER_ID, proposed.id, NOW), SESSION)

      expect(action).toEqual(expect.objectContaining({ status: AssistantActionStatus.FAILED, reason: AssistantActionReason.STEP_FAILED }))
      expect(action.steps).toEqual([{ name: 'rename', status: 'done' }, { name: 'add_note', status: 'failed', error: 'FORBIDDEN' }])
      expect(store.rows[0].steps).toEqual(action.steps)
      expect(getOutcomeNote(action)).toContain('rename: done, add_note: failed (FORBIDDEN)')
    })

    it('reports the steps after a failing one as not run', async () => {
      const proposed = await proposeRename()
      apiRequest.mockImplementation(async method => method === 'GET' ? { status: 200, body: { id: MEMBER_ID, firstName } } : { status: 500, body: undefined })
      const action = await service.execute(await service.claim(USER_ID, proposed.id, NOW), SESSION)
      expect(action.steps).toEqual([{ name: 'rename', status: 'failed', error: 'HTTP 500' }, { name: 'add_note', status: 'not_run' }])
      expect(writes()).toHaveLength(1)
    })

    it('refuses to run when the data changed since the card was shown', async () => {
      const proposed = await proposeRename()
      firstName = 'Lucia'
      const action = await service.execute(await service.claim(USER_ID, proposed.id, NOW), SESSION)

      expect(action).toEqual(expect.objectContaining({ status: AssistantActionStatus.FAILED, reason: AssistantActionReason.DATA_CHANGED }))
      expect(action.steps.every(({ status }) => status === 'not_run')).toBe(true)
      expect(writes()).toEqual([])
      expect(getOutcomeNote(action)).toMatch(/data changed.*propose a new change/)
    })

    it('refuses to run when the data can no longer be read with the user\'s rights', async () => {
      const proposed = await proposeRename()
      apiRequest.mockResolvedValue({ status: 404, body: { message: 'Member not found' } })
      const action = await service.execute(await service.claim(USER_ID, proposed.id, NOW), SESSION)
      expect(action.reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(writes()).toEqual([])
    })

    it('cannot be confirmed twice', async () => {
      const proposed = await proposeRename()
      await service.claim(USER_ID, proposed.id, NOW)
      await expect(service.claim(USER_ID, proposed.id, NOW)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_NOT_PENDING'))
    })

    it('cannot be confirmed twice concurrently, even by two API processes', async () => {
      const proposed = await proposeRename()
      const results = await Promise.allSettled([createService(), createService()].map(instance => instance.claim(USER_ID, proposed.id, NOW)))
      expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
      expect(store.rows[0].status).toBe(AssistantActionStatus.RUNNING)
    })

    it('cannot be confirmed or cancelled by another user', async () => {
      const proposed = await proposeRename()
      await expect(service.claim(OTHER_USER_ID, proposed.id, NOW)).rejects.toEqual(new NotFoundException('ASSISTANT_ACTION_NOT_FOUND'))
      await expect(service.cancel(OTHER_USER_ID, proposed.id, NOW)).rejects.toEqual(new NotFoundException('ASSISTANT_ACTION_NOT_FOUND'))
      expect(store.rows[0].status).toBe(AssistantActionStatus.PENDING)
    })

    it('cannot be confirmed after a cancellation', async () => {
      const proposed = await proposeRename()
      const cancelled = await service.cancel(USER_ID, proposed.id, NOW)
      expect(cancelled).toEqual(expect.objectContaining({ status: AssistantActionStatus.CANCELLED, reason: AssistantActionReason.CANCELLED_BY_USER }))
      await expect(service.claim(USER_ID, proposed.id, NOW)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_NOT_PENDING'))
      await expect(service.cancel(USER_ID, proposed.id, NOW)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_NOT_PENDING'))
    })

    it(`cannot be confirmed or cancelled after ${ACTION_EXPIRY_MINUTES} minutes`, async () => {
      const proposed = await proposeRename()
      const later = new Date(NOW.getTime() + ACTION_EXPIRY_MINUTES * 60_000)
      await expect(service.claim(USER_ID, proposed.id, later)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_EXPIRED'))
      expect(store.rows[0].status).toBe(AssistantActionStatus.EXPIRED)
      await expect(service.cancel(USER_ID, proposed.id, later)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_EXPIRED'))
      expect(writes()).toEqual([])
    })
  })

  describe('outcomes for the next message', () => {
    it('cancels the pending card on a new message and reports it once', async () => {
      const proposed = await proposeRename()
      const outcomes = await service.closePendingAndTakeOutcomes(USER_ID, NOW)

      expect(store.rows[0]).toEqual(expect.objectContaining({ status: AssistantActionStatus.CANCELLED, reason: AssistantActionReason.REPLACED }))
      expect(outcomes.actionIds).toEqual([proposed.id])
      expect(outcomes.notes).toEqual([expect.stringMatching(/^\[Lonard\] .*cancelled because the user sent a new message/)])

      await service.markReported(outcomes.actionIds, NOW)
      expect(await service.closePendingAndTakeOutcomes(USER_ID, NOW)).toEqual({ notes: [], actionIds: [] })
    })

    it('reports an expired card as expired, and a cancelled one as cancelled', async () => {
      const expired = await proposeRename(USER_ID, new Date(NOW.getTime() - 60 * 60_000))
      expect(store.rows[0].status).toBe(AssistantActionStatus.PENDING)
      const { notes } = await service.closePendingAndTakeOutcomes(USER_ID, NOW)
      expect(store.rows[0].id).toBe(expired.id)
      expect(notes).toEqual([expect.stringContaining('expired before the user confirmed it')])

      const cancelled = await proposeRename()
      await service.cancel(USER_ID, cancelled.id, NOW)
      await service.markReported([expired.id], NOW)
      expect((await service.closePendingAndTakeOutcomes(USER_ID, NOW)).notes).toEqual([expect.stringContaining('was cancelled by the user')])
    })

    it('only reports the outcomes of the user\'s own actions', async () => {
      await proposeRename(OTHER_USER_ID)
      expect(await service.closePendingAndTakeOutcomes(USER_ID, NOW)).toEqual({ notes: [], actionIds: [] })
      expect(store.rows[0].status).toBe(AssistantActionStatus.PENDING)
    })
  })
})
