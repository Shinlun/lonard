import { ConflictException, INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../../test/test-access.utils'
import { Role } from '../../auth/auth.entity'
import { AssistantStatus } from '../assistant-budget'
import { AnswerOptions, AssistantChatService } from '../assistant-chat.service'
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

  const chatService = {
    answer: jest.fn(async ({ onStart, emit }: AnswerOptions) => {
      onStart()
      emit({ type: 'text', text: 'Bob was born on ' })
      emit({ type: 'text', text: '4 March.' })
      emit({ type: 'done' })
    }),
  }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: AssistantController,
      providers: [
        { provide: AssistantService, useValue: assistantService },
        { provide: AssistantConversationService, useValue: conversationService },
        { provide: AssistantChatService, useValue: chatService },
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

  describe('messages', () => {
    it('refuses a message without a session', async () => {
      await requestAs(app, null, 'post', '/assistant/messages').send({ text: 'Hello' }).expect(401)
      expect(chatService.answer).not.toHaveBeenCalled()
    })

    it('rejects an empty message', async () => {
      await requestAs(app, user, 'post', '/assistant/messages').send({ text: '  ' }).expect(400)
      expect(chatService.answer).not.toHaveBeenCalled()
    })

    it('streams the answer as server-sent events, for the session user and with the session cookie', async () => {
      const response = await requestAs(app, user, 'post', '/assistant/messages?userId=admin-1')
        .set('cookie', 'better-auth.session_token=abc')
        .send({ text: 'When is Bob\'s birthday?', userId: admin.id })
        .expect(200)
        .expect('content-type', /text\/event-stream/)

      expect(chatService.answer).toHaveBeenCalledWith(expect.objectContaining({
        userId: user.id,
        text: 'When is Bob\'s birthday?',
        session: { cookie: 'better-auth.session_token=abc' },
      }))
      expect(response.text).toBe([
        'event: text\ndata: {"type":"text","text":"Bob was born on "}\n\n',
        'event: text\ndata: {"type":"text","text":"4 March."}\n\n',
        'event: done\ndata: {"type":"done"}\n\n',
      ].join(''))
    })

    it('answers with an HTTP error when the answer cannot start', async () => {
      chatService.answer.mockRejectedValueOnce(new ConflictException('ASSISTANT_BUSY'))
      const response = await requestAs(app, user, 'post', '/assistant/messages').send({ text: 'Hello' }).expect(409)
      expect(response.body.message).toBe('ASSISTANT_BUSY')
    })

    it('ends the stream with an error event when the answer fails after it started', async () => {
      chatService.answer.mockImplementationOnce(async ({ onStart }: AnswerOptions) => {
        onStart()
        throw new Error('database down')
      })
      const response = await requestAs(app, user, 'post', '/assistant/messages').send({ text: 'Hello' }).expect(200)
      expect(response.text).toBe('event: error\ndata: {"type":"error","code":"unknown"}\n\n')
    })
  })
})
