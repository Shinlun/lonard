import { INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../../test/test-access.utils'
import { Role } from '../../auth/auth.entity'
import { AssistantStatus } from '../assistant-budget'
import { AssistantController } from '../assistant.controller'
import { AssistantService } from '../assistant.service'

// The real AuthService needs a database connection
jest.mock('../../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const user: TestSessionUser = { id: 'user-1', role: Role.USER, member: { id: 'member-1' } }
const withoutMember: TestSessionUser = { id: 'user-without-member', role: Role.USER }

describe('assistantController access', () => {
  let app: INestApplication
  const assistantService = {
    getStatus: jest.fn().mockResolvedValue({ status: AssistantStatus.AVAILABLE, usagePercent: 42, resetAt: new Date('2026-04-01T00:00:00Z') }),
  }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: AssistantController,
      providers: [{ provide: AssistantService, useValue: assistantService }],
      users: [user, withoutMember],
      em: {},
    })
  })

  beforeEach(() => jest.clearAllMocks())

  afterAll(() => app.close())

  it('refuses a request without a session', async () => {
    await requestAs(app, null, 'get', '/assistant/status').expect(401)
    expect(assistantService.getStatus).not.toHaveBeenCalled()
  })

  it.each([['a user', user], ['a user without a member', withoutMember]])('returns the status of the session user for %s, without amounts', async (_name, sessionUser) => {
    const response = await requestAs(app, sessionUser, 'get', '/assistant/status').expect(200)
    expect(assistantService.getStatus).toHaveBeenCalledWith(sessionUser.id)
    expect(response.body).toEqual({ status: 'available', usagePercent: 42, resetAt: '2026-04-01T00:00:00.000Z' })
  })

  it('ignores a user id passed by the client', async () => {
    await requestAs(app, user, 'get', '/assistant/status?userId=user-without-member').expect(200)
    expect(assistantService.getStatus).toHaveBeenCalledWith(user.id)
  })
})
