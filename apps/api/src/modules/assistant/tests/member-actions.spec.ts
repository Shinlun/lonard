import { deleteMemberAction } from '../actions/delete-member.action'
import { transferManagementAction } from '../actions/transfer-management.action'
import { updateMemberAction } from '../actions/update-member.action'
import { ASSISTANT_ACTION_DEFINITIONS } from '../assistant-action-definitions'
import { AssistantActionReason, AssistantActionStatus, AssistantActionStepStatus } from '../assistant-action.entity'
import { createActionHarness } from './action-harness.fixtures'
import { ANNA, NINA, PAUL, TOM } from './family-api.fixtures'

describe('member actions', () => {
  let harness: ReturnType<typeof createActionHarness>

  beforeEach(() => {
    harness = createActionHarness([updateMemberAction, transferManagementAction, deleteMemberAction])
  })

  it('are offered to the model, in a fixed order', () => {
    expect(ASSISTANT_ACTION_DEFINITIONS.map(({ tool }) => tool.name)).toEqual([
      'create_member',
      'update_member',
      'transfer_management',
      'delete_member',
      'create_relation',
      'update_relation',
      'delete_relation',
      'create_event',
      'update_event',
      'delete_event',
      'update_theme_color',
      'update_email_preferences',
      'reset_tours',
    ])
  })

  it('use no nullable parameters in their tool schemas', () => {
    // Strict tools have a limit on union-typed parameters across the tool list
    const unions = ASSISTANT_ACTION_DEFINITIONS
      .filter(({ tool }) => tool.name !== 'create_member')
      .flatMap(({ tool }) => JSON.stringify(tool.input_schema).match(/"type":\[/g) ?? [])
    expect(unions).toEqual([])
  })

  describe('update_member', () => {
    it('shows the old and new values, then sends only the changed fields', async () => {
      const action = await harness.propose('update_member', { memberId: TOM.id, changes: [{ field: 'city', value: 'Nantes' }, { field: 'nickname', value: 'Tommy' }] })

      expect(action.card).toEqual({
        isDestructive: false,
        fields: [
          { name: 'member', newValue: 'Tom Weber' },
          { name: 'city', oldValue: 'Lyon', newValue: 'Nantes' },
          { name: 'nickname', oldValue: null, newValue: 'Tommy' },
        ],
        alsoDeleted: [],
      })
      const result = await harness.confirm(action.id)
      expect(result.status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['PATCH', `/members/${TOM.id}`, { city: 'Nantes', nickname: 'Tommy' }]])
    })

    it('clears a field with an empty value and lists the birthday it deletes', async () => {
      const action = await harness.propose('update_member', { memberId: TOM.id, changes: [{ field: 'birthDate', value: '' }] })

      expect(action.card.fields).toContainEqual({ name: 'birthDate', oldValue: '1990-01-15', newValue: null })
      expect(action.card.alsoDeleted).toEqual(['The birthday event of Tom Weber'])
      await harness.confirm(action.id)
      expect(harness.api.writes()).toEqual([['PATCH', `/members/${TOM.id}`, { birthDate: null }]])
    })

    it('fails without writing when the route refuses the user', async () => {
      harness.api.deny('PATCH', `/members/${NINA.id}`)

      const result = await harness.proposeAndConfirm('update_member', { memberId: NINA.id, changes: [{ field: 'city', value: 'Berlin' }] })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps).toEqual([{ name: 'update_member', status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' }])
    })

    it('runs nothing if the value changed since the card was shown', async () => {
      const action = await harness.propose('update_member', { memberId: TOM.id, changes: [{ field: 'city', value: 'Nantes' }] })
      harness.api.setMember(TOM.id, { city: 'Paris' })

      const result = await harness.confirm(action.id)

      expect(result.reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })

    it.each([
      ['an account', { memberId: TOM.id, changes: [{ field: 'authUser', value: 'x' }] }, 'changes.0.field'],
      ['a role', { memberId: TOM.id, changes: [{ field: 'city', value: 'Lyon' }], role: 'admin' }, 'role'],
      ['the manager', { memberId: TOM.id, changes: [{ field: 'createdBy', value: 'user-nina' }] }, 'changes.0.field'],
      ['an empty first name', { memberId: TOM.id, changes: [{ field: 'firstName', value: ' ' }] }, 'firstName cannot be empty'],
      ['an invalid date', { memberId: TOM.id, changes: [{ field: 'birthDate', value: '15/01/1990' }] }, 'birthDate must be a date'],
      ['an invalid gender', { memberId: TOM.id, changes: [{ field: 'gender', value: 'woman' }] }, 'gender must be one of'],
      ['a field changed twice', { memberId: TOM.id, changes: [{ field: 'city', value: 'A' }, { field: 'city', value: 'B' }] }, 'city is changed twice'],
      ['no change', { memberId: TOM.id, changes: [] }, 'changes'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('update_member', input)).toContain(message)
    })

    it('refuses a member the user cannot see', async () => {
      expect(await harness.refused('update_member', { memberId: '00000000-0000-4000-8000-000000000099', changes: [{ field: 'city', value: 'Lyon' }] })).toContain('does not exist or the user cannot see it')
    })
  })

  describe('transfer_management', () => {
    it('sends the account id of the new manager, read from the API', async () => {
      const action = await harness.propose('transfer_management', { memberId: TOM.id, newManagerId: NINA.id })

      expect(action.card.fields).toEqual([{ name: 'member', newValue: 'Tom Weber' }, { name: 'manager', newValue: 'Nina Klein' }])
      const result = await harness.confirm(action.id)
      expect(result.status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['PATCH', `/members/${TOM.id}`, { createdBy: NINA.authUser.id }]])
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('PATCH', `/members/${TOM.id}`)

      const result = await harness.proposeAndConfirm('transfer_management', { memberId: TOM.id, newManagerId: NINA.id })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps[0]).toMatchObject({ status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' })
    })

    it('runs nothing if the new manager lost their account', async () => {
      const action = await harness.propose('transfer_management', { memberId: TOM.id, newManagerId: NINA.id })
      harness.api.setMember(NINA.id, { authUser: undefined })

      expect((await harness.confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })

    it.each([
      ['a profile with an account', { memberId: NINA.id, newManagerId: ANNA.id }, 'has an account'],
      ['a manager without an account', { memberId: TOM.id, newManagerId: PAUL.id }, 'has no account'],
      ['the current manager', { memberId: TOM.id, newManagerId: ANNA.id }, 'already manages'],
      ['an account id instead of a member', { memberId: TOM.id, newManagerId: NINA.id, createdBy: 'user-nina' }, 'createdBy'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('transfer_management', input)).toContain(message)
    })
  })

  describe('delete_member', () => {
    it('lists the relations, the birthday and the anniversary deleted with the profile', async () => {
      // Paul created the wedding anniversary
      harness.api.setRelation('00000000-0000-4000-8000-0000000000e1', { member1Id: PAUL.id, member2Id: ANNA.id })

      const action = await harness.propose('delete_member', { memberId: PAUL.id })

      expect(action.card).toEqual({
        isDestructive: true,
        fields: [
          { name: 'member', oldValue: 'Paul Weber', newValue: null },
          { name: 'birthDate', oldValue: '1958-11-20', newValue: null },
        ],
        alsoDeleted: [
          'Paul Weber and Anna Weber (spouse)',
          'Paul Weber is the parent of Tom Weber',
          'The birthday event of Paul Weber',
          'The wedding anniversary event of Paul Weber and Anna Weber',
        ],
      })
      const result = await harness.confirm(action.id)
      expect(result.status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['DELETE', `/members/${PAUL.id}`, undefined]])
    })

    it('refuses a member with an account and points to the profile page', async () => {
      const message = await harness.refused('delete_member', { memberId: NINA.id })

      expect(message).toContain('Nina Klein has an account')
      expect(message).toContain('also delete the account')
      expect(message).toContain('profile page')
    })

    it('runs nothing if the member got an account since the card was shown', async () => {
      const action = await harness.propose('delete_member', { memberId: TOM.id })
      harness.api.setMember(TOM.id, { authUser: { id: 'user-tom' } })

      expect((await harness.confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('DELETE', `/members/${TOM.id}`)

      const result = await harness.proposeAndConfirm('delete_member', { memberId: TOM.id })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps).toEqual([{ name: 'delete_member', status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' }])
    })
  })
})
