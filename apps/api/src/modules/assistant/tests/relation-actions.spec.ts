import { createRelationAction } from '../actions/create-relation.action'
import { deleteRelationAction } from '../actions/delete-relation.action'
import { updateRelationAction } from '../actions/update-relation.action'
import { AssistantActionReason, AssistantActionStatus, AssistantActionStepStatus } from '../assistant-action.entity'
import { createActionHarness } from './action-harness.fixtures'
import { ANNA, ANNA_TOM_ID, NINA, PAUL, TOM, WEDDING_ID } from './family-api.fixtures'

const relationInput = (overrides: object = {}) => ({ type: 'partner', member1Id: TOM.id, member2Id: NINA.id, startedAt: '2020-09-01', endedAt: '', ...overrides })

describe('relation actions', () => {
  let harness: ReturnType<typeof createActionHarness>

  beforeEach(() => {
    harness = createActionHarness([createRelationAction, updateRelationAction, deleteRelationAction])
  })

  describe('create_relation', () => {
    it('creates the link between two members', async () => {
      const action = await harness.propose('create_relation', relationInput())

      expect(action.card.fields).toEqual([
        { name: 'type', newValue: 'partner' },
        { name: 'member', newValue: 'Tom Weber' },
        { name: 'member', newValue: 'Nina Klein' },
        { name: 'startedAt', newValue: '2020-09-01' },
        { name: 'endedAt', newValue: null },
      ])
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['POST', '/relations', { type: 'partner', member1Id: TOM.id, member2Id: NINA.id, startedAt: '2020-09-01', endedAt: null }]])
    })

    it('shows the anniversary a current marriage creates', async () => {
      const action = await harness.propose('create_relation', relationInput({ type: 'spouse' }))

      expect(action.card.fields).toContainEqual({ name: 'anniversaryEvent', newValue: '2020-09-01' })
    })

    it('names the parent and the child of a parent link', async () => {
      const action = await harness.propose('create_relation', relationInput({ type: 'parent', member1Id: NINA.id, member2Id: PAUL.id, startedAt: '' }))

      expect(action.card.fields).toEqual([
        { name: 'type', newValue: 'parent' },
        { name: 'parent', newValue: 'Nina Klein' },
        { name: 'child', newValue: 'Paul Weber' },
      ])
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('POST', '/relations')

      const result = await harness.proposeAndConfirm('create_relation', relationInput())

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps).toEqual([{ name: 'create_relation', status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' }])
    })

    it.each([
      ['two members already linked', relationInput({ member1Id: ANNA.id, member2Id: PAUL.id }), 'already linked'],
      ['a third parent', relationInput({ type: 'parent', member1Id: NINA.id, member2Id: TOM.id, startedAt: '' }), 'already has 2 parents'],
      ['a member linked to themselves', relationInput({ member2Id: TOM.id }), 'themselves'],
      ['dates on a parent link', relationInput({ type: 'parent', member1Id: NINA.id, member2Id: PAUL.id }), 'a parent relation has no dates'],
      ['an end before the start', relationInput({ endedAt: '2019-01-01' }), 'endedAt must not be before startedAt'],
      ['an invalid date', relationInput({ startedAt: 'last year' }), 'startedAt'],
      ['a role', relationInput({ role: 'admin' }), 'role'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('create_relation', input)).toContain(message)
    })
  })

  describe('update_relation', () => {
    it('records a divorce and lists the anniversary it deletes', async () => {
      const action = await harness.propose('update_relation', { memberId: PAUL.id, relationId: WEDDING_ID, changes: [{ field: 'endedAt', value: '2024-02-01' }] })

      expect(action.card).toEqual({
        isDestructive: false,
        fields: [
          { name: 'relation', newValue: 'Anna Weber and Paul Weber (spouse)' },
          { name: 'endedAt', oldValue: null, newValue: '2024-02-01' },
        ],
        alsoDeleted: ['The wedding anniversary event of Anna Weber and Paul Weber'],
      })
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['PATCH', `/relations/${WEDDING_ID}`, { endedAt: '2024-02-01' }]])
    })

    it('moves the wedding date without deleting anything', async () => {
      const action = await harness.propose('update_relation', { memberId: ANNA.id, relationId: WEDDING_ID, changes: [{ field: 'startedAt', value: '1985-06-08' }] })

      expect(action.card.fields).toContainEqual({ name: 'startedAt', oldValue: '1985-06-01', newValue: '1985-06-08' })
      expect(action.card.alsoDeleted).toEqual([])
    })

    it('runs nothing if the relation changed since the card was shown', async () => {
      const action = await harness.propose('update_relation', { memberId: ANNA.id, relationId: WEDDING_ID, changes: [{ field: 'startedAt', value: '1985-06-08' }] })
      harness.api.setRelation(WEDDING_ID, { endedAt: '2001-01-01T00:00:00.000Z' })

      expect((await harness.confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('PATCH', `/relations/${WEDDING_ID}`)

      const result = await harness.proposeAndConfirm('update_relation', { memberId: ANNA.id, relationId: WEDDING_ID, changes: [{ field: 'startedAt', value: '1985-06-08' }] })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps[0]).toMatchObject({ status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' })
    })

    it.each([
      ['a parent link', { memberId: TOM.id, relationId: ANNA_TOM_ID, changes: [{ field: 'startedAt', value: '1990-01-15' }] }, 'no dates'],
      ['a relation of another member', { memberId: NINA.id, relationId: WEDDING_ID, changes: [{ field: 'startedAt', value: '1985-06-08' }] }, 'has no relation'],
      ['an end before the start', { memberId: ANNA.id, relationId: WEDDING_ID, changes: [{ field: 'endedAt', value: '1980-01-01' }] }, 'cannot be before'],
      ['another field', { memberId: ANNA.id, relationId: WEDDING_ID, changes: [{ field: 'type', value: 'partner' }] }, 'changes.0.field'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('update_relation', input)).toContain(message)
    })
  })

  describe('delete_relation', () => {
    it('deletes a marriage and lists its anniversary', async () => {
      const action = await harness.propose('delete_relation', { memberId: ANNA.id, relationId: WEDDING_ID })

      expect(action.card).toEqual({
        isDestructive: true,
        fields: [
          { name: 'relation', oldValue: 'Anna Weber and Paul Weber (spouse)', newValue: null },
          { name: 'startedAt', oldValue: '1985-06-01', newValue: null },
          { name: 'endedAt', oldValue: null, newValue: null },
        ],
        alsoDeleted: ['The wedding anniversary event of Anna Weber and Paul Weber'],
      })
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['DELETE', `/relations/${WEDDING_ID}`, undefined]])
    })

    it('deletes a parent link', async () => {
      const action = await harness.propose('delete_relation', { memberId: TOM.id, relationId: ANNA_TOM_ID })

      expect(action.card.fields).toEqual([{ name: 'relation', oldValue: 'Anna Weber is the parent of Tom Weber', newValue: null }])
      expect(action.card.alsoDeleted).toEqual([])
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('DELETE', `/relations/${ANNA_TOM_ID}`)

      const result = await harness.proposeAndConfirm('delete_relation', { memberId: TOM.id, relationId: ANNA_TOM_ID })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps[0]).toMatchObject({ status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' })
    })

    it('runs nothing if the relation was deleted since the card was shown', async () => {
      const action = await harness.propose('delete_relation', { memberId: TOM.id, relationId: ANNA_TOM_ID })
      await harness.api.request('DELETE', `/relations/${ANNA_TOM_ID}`, {})
      harness.api.request.mockClear()

      expect((await harness.confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })
  })
})
