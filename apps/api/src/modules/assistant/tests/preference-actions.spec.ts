import type { ApiRequest } from '../assistant-tools'
import { INestApplication } from '@nestjs/common'
import supertest from 'supertest'
import { createAccessTestApp, TestSessionUser } from '../../../test/test-access.utils'
import { Role } from '../../auth/auth.entity'
import { UsersController } from '../../users/users.controller'
import { UsersService } from '../../users/users.service'
import { resetToursAction } from '../actions/reset-tours.action'
import { updateEmailPreferencesAction } from '../actions/update-email-preferences.action'
import { updateThemeColorAction } from '../actions/update-theme-color.action'
import { AssistantActionReason, AssistantActionStatus } from '../assistant-action.entity'
import { AssistantActionService } from '../assistant-action.service'
import { runToolCalls } from '../assistant-tools'
import { createActionStore } from './assistant-action.fixtures'
import { NOW, toolUse } from './family-api.fixtures'

jest.mock('../../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const USER: TestSessionUser = { id: '00000000-0000-4000-8000-0000000000b1', role: Role.USER }
const ADMIN: TestSessionUser = { id: '00000000-0000-4000-8000-0000000000b2', role: Role.ADMIN }
const OTHER: TestSessionUser = { id: '00000000-0000-4000-8000-0000000000b3', role: Role.USER }

function account(id: string) {
  return {
    id,
    uiPreferences: { theme: 'dark', language: 'fr', primaryColor: 'emerald' },
    emailPreferences: { newContent: true, eventsReminders: true, recaps: false },
    completedTours: { home: '2026-01-01T00:00:00.000Z' } as Record<string, string>,
  }
}

/** The actions go through the real UsersController and UsersService, behind the real AuthGuard. */
describe('preference actions', () => {
  let app: INestApplication
  let accounts: Map<string, ReturnType<typeof account>>
  let store: ReturnType<typeof createActionStore>
  let service: AssistantActionService
  let writes: [string, string, unknown][]

  const usersEm = {
    findOne: async (_entity: unknown, id: string) => accounts.get(id) ?? null,
    assign: Object.assign,
    flush: async () => {},
    // The only query run here is the one of `resetTours`
    getConnection: () => ({
      execute: async (_sql: string, [id]: string[]) => {
        const user = accounts.get(id)
        if (!user) {
          return []
        }
        user.completedTours = {}
        return [{ completed_tours: {} }]
      },
    }),
  }

  /** In this test app, the test user header stands for the session cookie. */
  const apiRequest: ApiRequest = async (method, path, session, body) => {
    if (method !== 'GET') {
      writes.push([method, path, body])
    }
    const verb = method.toLowerCase() as 'get' | 'patch' | 'delete'
    const response = await supertest(app.getHttpServer())[verb](path).set('x-test-user-id', session.cookie ?? '').send(body as object | undefined)
    return { status: response.status, body: response.body }
  }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: UsersController,
      providers: [{ provide: UsersService, useValue: new UsersService(usersEm as never) }],
      users: [USER, ADMIN, OTHER],
      em: {},
    })
  })

  beforeEach(() => {
    accounts = new Map([USER, ADMIN, OTHER].map(({ id }) => [id, account(id)]))
    store = createActionStore()
    writes = []
    service = new AssistantActionService(store.em as never, [updateThemeColorAction, updateEmailPreferencesAction, resetToursAction], apiRequest)
  })

  afterAll(() => app.close())

  async function propose(name: string, input: object, user = USER) {
    const { results, action } = await service.propose(user.id, [toolUse(name, input)], { cookie: user.id }, NOW)
    if (!action) {
      throw new Error(`Not proposed: ${JSON.stringify(results)}`)
    }
    expect(writes).toEqual([])
    return action
  }

  const confirm = async (actionId: string, user = USER) => service.execute(await service.claim(user.id, actionId, NOW), { cookie: user.id })

  async function refused(name: string, input: object) {
    const { results, action } = await service.propose(USER.id, [toolUse(name, input)], { cookie: USER.id }, NOW)
    expect(action).toBeUndefined()
    expect(results[0].is_error).toBe(true)
    expect(store.rows).toEqual([])
    expect(writes).toEqual([])
    return String(results[0].content)
  }

  const CHANGES = [
    ['update_theme_color', { primaryColor: 'violet' }, { uiPreferences: { theme: 'dark', language: 'fr', primaryColor: 'violet' } }],
    ['update_email_preferences', { changes: [{ field: 'newContent', value: 'false' }, { field: 'recaps', value: 'true' }] }, { emailPreferences: { newContent: false, eventsReminders: true, recaps: true } }],
    ['reset_tours', {}, { completedTours: {} }],
  ] as const

  describe.each([['a user', USER], ['an administrator', ADMIN]])('for %s', (_who, user) => {
    it.each(CHANGES)('%s changes only the session user, once confirmed', async (name, input, expected) => {
      const action = await propose(name, input, user)
      expect(accounts.get(user.id)).toEqual(account(user.id))

      expect((await confirm(action.id, user)).status).toBe(AssistantActionStatus.DONE)

      for (const { id } of [USER, ADMIN, OTHER]) {
        expect(accounts.get(id)).toEqual(id === user.id ? { ...account(id), ...expected } : account(id))
      }
    })
  })

  it.each(CHANGES)('%s refuses a user id from the model', async (name, input) => {
    expect(await refused(name, { ...input, userId: OTHER.id })).toContain('userId')
  })

  describe('cards', () => {
    it('shows the old and new color', async () => {
      expect((await propose('update_theme_color', { primaryColor: 'rose' })).card.fields).toEqual([{ name: 'primaryColor', oldValue: 'emerald', newValue: 'rose' }])
    })

    it('shows only the email preferences that change', async () => {
      const action = await propose('update_email_preferences', { changes: [{ field: 'newContent', value: 'false' }, { field: 'recaps', value: 'false' }] })
      expect(action.card.fields).toEqual([{ name: 'newContent', oldValue: 'true', newValue: 'false' }])
    })

    it('shows the tours to replay', async () => {
      expect((await propose('reset_tours', {})).card.fields).toEqual([{ name: 'tours', newValue: 'replay' }])
    })
  })

  describe('refused proposals', () => {
    it.each([
      ['an unavailable color, with the available ones', 'update_theme_color', { primaryColor: 'turquoise' }, /emerald.*blue.*violet.*amber.*rose/],
      ['another UI preference', 'update_theme_color', { primaryColor: 'rose', theme: 'light' }, /theme/],
      ['the current color', 'update_theme_color', { primaryColor: 'emerald' }, /already emerald/],
      ['an unknown email preference, with the available ones', 'update_email_preferences', { changes: [{ field: 'comments', value: 'true' }] }, /newContent.*eventsReminders.*recaps/],
      ['an invalid email value', 'update_email_preferences', { changes: [{ field: 'recaps', value: 'weekly' }] }, /recaps must be "true" or "false"/],
      ['email values already in place', 'update_email_preferences', { changes: [{ field: 'recaps', value: 'false' }] }, /already have the requested values/],
      ['no email preference', 'update_email_preferences', { changes: [] }, /changes/],
    ])('%s', async (_case, name, input, message) => {
      expect(await refused(name, input)).toMatch(message)
    })

    it('a tour reset when no tour is completed', async () => {
      accounts.get(USER.id)!.completedTours = {}
      expect(await refused('reset_tours', {})).toContain('nothing to reset')
    })
  })

  it('changes nothing if the color changed since the card was shown', async () => {
    const action = await propose('update_theme_color', { primaryColor: 'violet' })
    accounts.get(USER.id)!.uiPreferences.primaryColor = 'blue'

    expect((await confirm(action.id)).reason).toBe(AssistantActionReason.DATA_CHANGED)
    expect(writes).toEqual([])
  })

  it('get_my_preferences reads the preferences of the session user, without the user id', async () => {
    accounts.get(USER.id)!.uiPreferences.primaryColor = 'amber'
    const [result] = await runToolCalls((path, session) => apiRequest('GET', path, session), [toolUse('get_my_preferences', {})], { cookie: USER.id })

    expect(JSON.parse(result.content as string)).toEqual({
      themeColor: 'amber',
      availableThemeColors: ['emerald', 'blue', 'violet', 'amber', 'rose'],
      emails: { newContent: true, eventsReminders: true, recaps: false },
      completedTours: ['home'],
    })
  })
})
