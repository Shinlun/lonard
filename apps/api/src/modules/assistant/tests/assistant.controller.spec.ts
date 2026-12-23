import { INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../../test/test-access.utils'
import { Role } from '../../auth/auth.entity'
import { AssistantStatus } from '../assistant-budget'
import { AssistantConversationService } from '../assistant-conversation.service'
import { AssistantController } from '../assistant.controller'
import { AssistantService } from '../assistant.service'

// The real AuthService needs a database connection
jest.mock('../../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const user: TestSessionUser = { id: 'user-1', role: Role.USER, member: { id: 'member-1' } }
const withoutMember: TestSessionUser = { id: 'user-without-member', role: Role.USER }
const admin: TestSessionUser = { id: 'admin-1', role: Role.ADMIN, member: { id: 'member-admin' } }

describe('assistantController access', () => {
  let app: INestApplication
  const assistantService = {
    getStatus: jest.fn().mockResolvedValue({ status: AssistantStatus.AVAILABLE, usagePercent: 42, resetAt: new Date('2026-04-01T00:00:00Z') }),
  }
  const conversationService = {
    getDisplayableConversation: jest.fn().mockResolvedValue({ messages: [{ id: '00000000-0000-4000-8000-000000000001', role: 'assistant', text: 'Hello', createdAt: new Date('2026-03-15T12:00:00Z') }] }),
    deleteConversation: jest.fn().mockResolvedValue(undefined),
  }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: AssistantController,
      providers: [
        { provide: AssistantService, useValue: assistantService },
        { provide: AssistantConversationService, useValue: conversationService },
      ],
      users: [user, withoutMember, admin],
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

  describe('conversation', () => {
    it.each([['get'], ['delete']] as const)('refuses %s without a session', async (method) => {
      await requestAs(app, null, method, '/assistant/conversation').expect(401)
      expect(conversationService.getDisplayableConversation).not.toHaveBeenCalled()
      expect(conversationService.deleteConversation).not.toHaveBeenCalled()
    })

    it.each([['a user', user], ['a user without a member', withoutMember], ['an admin', admin]])('reads only the conversation of the session user for %s', async (_name, sessionUser) => {
      const response = await requestAs(app, sessionUser, 'get', '/assistant/conversation').expect(200)
      expect(conversationService.getDisplayableConversation).toHaveBeenCalledTimes(1)
      expect(conversationService.getDisplayableConversation).toHaveBeenCalledWith(sessionUser.id)
      expect(response.body.messages).toEqual([{ id: '00000000-0000-4000-8000-000000000001', role: 'assistant', text: 'Hello', createdAt: '2026-03-15T12:00:00.000Z' }])
    })

    it.each([['a user', user], ['an admin', admin]])('deletes only the conversation of the session user for %s', async (_name, sessionUser) => {
      await requestAs(app, sessionUser, 'delete', '/assistant/conversation').expect(204)
      expect(conversationService.deleteConversation).toHaveBeenCalledTimes(1)
      expect(conversationService.deleteConversation).toHaveBeenCalledWith(sessionUser.id)
    })

    it('cannot reach another account\'s conversation, admins included', async () => {
      await requestAs(app, admin, 'get', `/assistant/conversation?userId=${user.id}`).expect(200)
      await requestAs(app, admin, 'delete', `/assistant/conversation?userId=${user.id}`).expect(204)
      await requestAs(app, admin, 'get', `/assistant/conversation/${user.id}`).expect(404)
      await requestAs(app, admin, 'delete', `/assistant/conversation/${user.id}`).expect(404)
      expect(conversationService.getDisplayableConversation.mock.calls).toEqual([[admin.id]])
      expect(conversationService.deleteConversation.mock.calls).toEqual([[admin.id]])
    })
  })
})
