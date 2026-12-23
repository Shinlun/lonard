import { INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../test/test-access.utils'
import { Role } from '../auth/auth.entity'
import { EventsController } from './events.controller'
import { EventsService } from './events.service'

// The real AuthService needs a database connection
jest.mock('../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const EVENT_URL = '/events/6f0f3f1e-7f0b-4c53-9a39-0d3f0f1c1a01'

const creator: TestSessionUser = { id: 'user-creator', role: Role.USER, member: { id: 'member-creator' } }
const other: TestSessionUser = { id: 'user-other', role: Role.USER, member: { id: 'member-other' } }
const withoutMember: TestSessionUser = { id: 'user-without-member', role: Role.USER }
const admin: TestSessionUser = { id: 'user-admin', role: Role.ADMIN, member: { id: 'member-admin' } }

describe('eventsController access', () => {
  let app: INestApplication
  const eventsService = { update: jest.fn(), remove: jest.fn() }
  const findOne = jest.fn()

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: EventsController,
      providers: [{ provide: EventsService, useValue: eventsService }],
      users: [creator, other, withoutMember, admin],
      em: { findOne },
    })
  })

  beforeEach(() => {
    jest.clearAllMocks()
    findOne.mockResolvedValue({ createdBy: { id: 'member-creator' } })
  })

  afterAll(() => app.close())

  it.each([['creator', creator], ['admin', admin]])('lets the %s delete an event', async (_name, user) => {
    await requestAs(app, user, 'delete', EVENT_URL).expect(200)
    expect(eventsService.remove).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['another user', other],
    ['a user without a member', withoutMember],
    ['an anonymous visitor', null],
  ])('refuses %s', async (_name, user) => {
    await requestAs(app, user, 'delete', EVENT_URL).expect(401)
    await requestAs(app, user, 'patch', EVENT_URL).send({ title: 'Changed' }).expect(401)
    expect(eventsService.remove).not.toHaveBeenCalled()
    expect(eventsService.update).not.toHaveBeenCalled()
  })

  it('refuses a user without a member when the event has no creator', async () => {
    findOne.mockResolvedValue({ createdBy: null })
    await requestAs(app, withoutMember, 'delete', EVENT_URL).expect(401)
  })

  it('refuses an unknown event', async () => {
    findOne.mockResolvedValue(null)
    await requestAs(app, creator, 'delete', EVENT_URL).expect(401)
  })
})
