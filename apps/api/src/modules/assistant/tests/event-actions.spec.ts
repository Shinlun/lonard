import { createEventAction } from '../actions/create-event.action'
import { deleteEventAction } from '../actions/delete-event.action'
import { updateEventAction } from '../actions/update-event.action'
import { AssistantActionReason, AssistantActionStatus, AssistantActionStepStatus } from '../assistant-action.entity'
import { createActionHarness } from './action-harness.fixtures'
import { BIRTHDAY_ID, NINA, PICNIC_ID, TOM } from './family-api.fixtures'

function eventInput(overrides: object = {}) {
  return {
    title: 'Family dinner',
    description: '',
    startDate: '2026-07-14T19:00:00+02:00',
    endDate: '2026-07-14T23:00:00+02:00',
    allDay: false,
    recurrence: 'none',
    public: false,
    guestIds: [TOM.id, NINA.id],
    ...overrides,
  }
}

describe('event actions', () => {
  let harness: ReturnType<typeof createActionHarness>

  beforeEach(() => {
    harness = createActionHarness([createEventAction, updateEventAction, deleteEventAction])
  })

  describe('create_event', () => {
    it('shows the event and its guests, then creates it', async () => {
      const action = await harness.propose('create_event', eventInput())

      expect(action.card.fields).toEqual([
        { name: 'title', newValue: 'Family dinner' },
        { name: 'description', newValue: null },
        { name: 'startDate', newValue: '2026-07-14T19:00:00+02:00' },
        { name: 'endDate', newValue: '2026-07-14T23:00:00+02:00' },
        { name: 'allDay', newValue: 'false' },
        { name: 'recurrence', newValue: 'none' },
        { name: 'public', newValue: 'false' },
        { name: 'guests', newValue: 'Tom Weber, Nina Klein' },
      ])
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['POST', '/events', {
        title: 'Family dinner',
        description: null,
        startDate: '2026-07-14T19:00:00+02:00',
        endDate: '2026-07-14T23:00:00+02:00',
        allDay: false,
        recurrence: null,
        public: false,
        guestIds: [TOM.id, NINA.id],
      }]])
    })

    it('creates a yearly all-day event', async () => {
      await harness.proposeAndConfirm('create_event', eventInput({ startDate: '2026-08-01', endDate: '2026-08-01', allDay: true, recurrence: 'YEARLY', guestIds: [] }))

      expect(harness.api.writes()[0][2]).toMatchObject({ startDate: '2026-08-01', allDay: true, recurrence: { freq: 'YEARLY' } })
    })

    it('fails when the route refuses the user', async () => {
      harness.api.deny('POST', '/events')

      const result = await harness.proposeAndConfirm('create_event', eventInput())

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps).toEqual([{ name: 'create_event', status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' }])
    })

    it.each([
      ['an end before the start', eventInput({ endDate: '2026-07-14T18:00:00+02:00' }), 'endDate must not be before startDate'],
      ['a time without offset', eventInput({ startDate: '2026-07-14T19:00:00' }), 'startDate'],
      ['an all-day event with times', eventInput({ allDay: true }), 'an all-day event has dates YYYY-MM-DD'],
      ['an unknown guest', eventInput({ guestIds: ['00000000-0000-4000-8000-000000000099'] }), 'does not exist or the user cannot see it'],
      ['an author', eventInput({ createdBy: TOM.id }), 'createdBy'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('create_event', input)).toContain(message)
    })
  })

  describe('update_event', () => {
    it('shows the old and new values, then sends only the changes', async () => {
      const action = await harness.propose('update_event', { eventId: PICNIC_ID, changes: [{ field: 'title', value: 'Big picnic' }, { field: 'public', value: 'false' }, { field: 'recurrence', value: 'YEARLY' }] })

      expect(action.card.fields).toEqual([
        { name: 'event', newValue: 'Picnic' },
        { name: 'title', oldValue: 'Picnic', newValue: 'Big picnic' },
        { name: 'public', oldValue: 'true', newValue: 'false' },
        { name: 'recurrence', oldValue: 'none', newValue: 'YEARLY' },
      ])
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['PATCH', `/events/${PICNIC_ID}`, { title: 'Big picnic', public: false, recurrence: { freq: 'YEARLY' } }]])
    })

    it('runs nothing if the event changed since the card was shown', async () => {
      const action = await harness.propose('update_event', { eventId: PICNIC_ID, changes: [{ field: 'title', value: 'Big picnic' }] })
      harness.api.setEvent(PICNIC_ID, { title: 'Barbecue' })

      expect((await harness.confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
      expect(harness.api.writes()).toEqual([])
    })

    it('fails when the route refuses the user (not the author)', async () => {
      harness.api.deny('PATCH', `/events/${PICNIC_ID}`)

      const result = await harness.proposeAndConfirm('update_event', { eventId: PICNIC_ID, changes: [{ field: 'title', value: 'Big picnic' }] })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps[0]).toMatchObject({ status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' })
    })

    it.each([
      ['a birthday', { eventId: BIRTHDAY_ID, changes: [{ field: 'title', value: 'Tom' }] }, 'update_member'],
      ['an end before the start', { eventId: PICNIC_ID, changes: [{ field: 'endDate', value: '2026-06-14T09:00:00Z' }] }, 'cannot be before'],
      ['an invalid boolean', { eventId: PICNIC_ID, changes: [{ field: 'allDay', value: 'yes' }] }, 'allDay must be "true" or "false"'],
      ['the guests', { eventId: PICNIC_ID, changes: [{ field: 'guestIds', value: TOM.id }] }, 'changes.0.field'],
      ['an empty title', { eventId: PICNIC_ID, changes: [{ field: 'title', value: '' }] }, 'title cannot be empty'],
    ])('refuses %s', async (_case, input, message) => {
      expect(await harness.refused('update_event', input)).toContain(message)
    })
  })

  describe('delete_event', () => {
    it('deletes the event', async () => {
      const action = await harness.propose('delete_event', { eventId: PICNIC_ID })

      expect(action.card).toEqual({
        isDestructive: true,
        fields: [
          { name: 'event', oldValue: 'Picnic', newValue: null },
          { name: 'startDate', oldValue: '2026-06-14T10:00:00.000Z', newValue: null },
        ],
        alsoDeleted: [],
      })
      expect((await harness.confirm(action.id)).status).toBe(AssistantActionStatus.DONE)
      expect(harness.api.writes()).toEqual([['DELETE', `/events/${PICNIC_ID}`, undefined]])
    })

    it('fails when the route refuses the user (not the author)', async () => {
      harness.api.deny('DELETE', `/events/${PICNIC_ID}`)

      const result = await harness.proposeAndConfirm('delete_event', { eventId: PICNIC_ID })

      expect(result.status).toBe(AssistantActionStatus.FAILED)
      expect(result.steps[0]).toMatchObject({ status: AssistantActionStepStatus.FAILED, error: 'Unauthorized' })
    })

    it('refuses a birthday', async () => {
      expect(await harness.refused('delete_event', { eventId: BIRTHDAY_ID })).toContain('birth date')
    })

    it('refuses an event the user cannot see', async () => {
      expect(await harness.refused('delete_event', { eventId: '00000000-0000-4000-8000-000000000099' })).toContain('does not exist or the user cannot see it')
    })
  })
})
