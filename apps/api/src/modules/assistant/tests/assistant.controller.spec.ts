import { BadRequestException, ConflictException, ForbiddenException, INestApplication, NotFoundException } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../../test/test-access.utils'
import { Role } from '../../auth/auth.entity'
import { AssistantActionStatus } from '../assistant-action.entity'
import { AssistantActionService } from '../assistant-action.service'
import { AssistantApiKeyService } from '../assistant-api-key.service'
import { AssistantStatus } from '../assistant-budget'
import { AnswerOptions, AssistantChatService, ConfirmOptions } from '../assistant-chat.service'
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
    getStatus: jest.fn().mockResolvedValue({ status: AssistantStatus.AVAILABLE, usagePercent: 42, resetAt: new Date('2026-04-01T00:00:00Z'), keySource: 'common', keyLastFour: null, isPersonalKeyAvailable: true }),
  }
  const conversationService = {
    getDisplayableConversation: jest.fn().mockResolvedValue({ messages: [{ id: '00000000-0000-4000-8000-000000000001', role: 'assistant', text: 'Hello', createdAt: new Date('2026-03-15T12:00:00Z') }], actions: [] }),
    deleteConversation: jest.fn().mockResolvedValue(undefined),
  }

  const ACTION_ID = '00000000-0000-4000-8000-0000000000c1'
  const actionDto = {
    id: ACTION_ID,
    type: 'rename_member',
    status: AssistantActionStatus.CANCELLED,
    reason: null,
    card: { isDestructive: false, fields: [], alsoDeleted: [] },
    steps: [],
    expiresAt: new Date('2026-03-15T12:15:00Z'),
    createdAt: new Date('2026-03-15T12:00:00Z'),
  }
  const chatService = {
    answer: jest.fn(async ({ onStart, emit }: AnswerOptions) => {
      onStart()
      emit({ type: 'text', text: 'Bob was born on ' })
      emit({ type: 'text', text: '4 March.' })
      emit({ type: 'done' })
    }),
    confirm: jest.fn(async ({ onStart, emit }: ConfirmOptions) => {
      onStart()
      emit({ type: 'action', action: { ...actionDto, status: AssistantActionStatus.DONE } })
      emit({ type: 'done' })
    }),
  }

  const actionService = {
    cancel: jest.fn().mockResolvedValue(actionDto),
  }

  const apiKeyService = {
    setKey: jest.fn().mockResolvedValue(undefined),
    deleteKey: jest.fn().mockResolvedValue(undefined),
  }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: AssistantController,
      providers: [
        { provide: AssistantService, useValue: assistantService },
        { provide: AssistantConversationService, useValue: conversationService },
        { provide: AssistantChatService, useValue: chatService },
        { provide: AssistantActionService, useValue: actionService },
        { provide: AssistantApiKeyService, useValue: apiKeyService },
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
    expect(response.body).toEqual({ status: 'available', usagePercent: 42, resetAt: '2026-04-01T00:00:00.000Z', keySource: 'common', keyLastFour: null, isPersonalKeyAvailable: true })
  })

  it('ignores a user id passed by the client', async () => {
    await requestAs(app, user, 'get', '/assistant/status?userId=user-without-member').expect(200)
    expect(assistantService.getStatus).toHaveBeenCalledWith(user.id)
  })

  describe('personal key', () => {
    const KEY = 'sk-ant-api03-secret-value-1234'

    it.each([['put'], ['delete']] as const)('refuses %s without a session', async (method) => {
      await requestAs(app, null, method, '/assistant/api-key').send({ apiKey: KEY }).expect(401)
      expect(apiKeyService.setKey).not.toHaveBeenCalled()
      expect(apiKeyService.deleteKey).not.toHaveBeenCalled()
    })

    it.each([['a user', user], ['an admin', admin]])('sets the key of the session user only for %s, and returns the status without the key', async (_name, sessionUser) => {
      assistantService.getStatus.mockResolvedValueOnce({ status: AssistantStatus.AVAILABLE, usagePercent: 0, resetAt: new Date('2026-04-01T00:00:00Z'), keySource: 'personal', keyLastFour: '1234', isPersonalKeyAvailable: true })
      const response = await requestAs(app, sessionUser, 'put', `/assistant/api-key?userId=${withoutMember.id}`).send({ apiKey: KEY, userId: withoutMember.id }).expect(200)
      expect(apiKeyService.setKey.mock.calls).toEqual([[sessionUser.id, KEY]])
      expect(response.body).toMatchObject({ keySource: 'personal', keyLastFour: '1234' })
      expect(JSON.stringify(response.body)).not.toContain('secret-value')
    })

    it('never returns the key: there is no route to read it, admins included', async () => {
      await requestAs(app, admin, 'get', '/assistant/api-key').expect(404)
      await requestAs(app, admin, 'get', `/assistant/api-key/${user.id}`).expect(404)
    })

    it('does not quote the key in validation errors', async () => {
      const tooLong = `sk-ant-api03-${'secret'.repeat(100)}`
      const response = await requestAs(app, user, 'put', '/assistant/api-key').send({ apiKey: tooLong }).expect(400)
      expect(JSON.stringify(response.body)).not.toContain('secret')
      await requestAs(app, user, 'put', '/assistant/api-key').send({ apiKey: 42 }).expect(400)
      expect(apiKeyService.setKey).not.toHaveBeenCalled()
    })

    it.each([
      [new BadRequestException('ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN'), 400],
      [new BadRequestException('ASSISTANT_API_KEY_INVALID'), 400],
      [new ForbiddenException('ASSISTANT_PERSONAL_KEY_UNAVAILABLE'), 403],
      [new ConflictException('ASSISTANT_BUSY'), 409],
    ])('answers %s with its code', async (error, status) => {
      apiKeyService.setKey.mockRejectedValueOnce(error)
      const response = await requestAs(app, user, 'put', '/assistant/api-key').send({ apiKey: KEY }).expect(status)
      expect(response.body.message).toBe(error.message)
      expect(JSON.stringify(response.body)).not.toContain('secret-value')
    })

    it.each([['a user', user], ['an admin', admin]])('deletes the key of the session user only for %s', async (_name, sessionUser) => {
      await requestAs(app, sessionUser, 'delete', `/assistant/api-key?userId=${withoutMember.id}`).expect(204)
      expect(apiKeyService.deleteKey.mock.calls).toEqual([[sessionUser.id]])
    })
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

  describe('actions', () => {
    it.each([['confirm'], ['cancel']])('refuses to %s without a session', async (verb) => {
      await requestAs(app, null, 'post', `/assistant/actions/${ACTION_ID}/${verb}`).expect(401)
      expect(chatService.confirm).not.toHaveBeenCalled()
      expect(actionService.cancel).not.toHaveBeenCalled()
    })

    it.each([['confirm'], ['cancel']])('rejects an invalid id to %s', async (verb) => {
      await requestAs(app, user, 'post', `/assistant/actions/not-an-id/${verb}`).expect(400)
    })

    it('confirms as the session user with the session cookie, and streams the result', async () => {
      const response = await requestAs(app, user, 'post', `/assistant/actions/${ACTION_ID}/confirm?userId=${admin.id}`)
        .set('cookie', 'better-auth.session_token=abc')
        .send({ userId: admin.id })
        .expect(200)
        .expect('content-type', /text\/event-stream/)

      expect(chatService.confirm).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id, actionId: ACTION_ID, session: { cookie: 'better-auth.session_token=abc' } }))
      expect(response.text).toMatch(/^event: action\ndata: \{"type":"action","action":\{"id":"[^"]+","type":"rename_member","status":"done"/)
      expect(response.text).toMatch(/event: done\ndata: \{"type":"done"\}\n\n$/)
    })

    it.each([
      [404, new NotFoundException('ASSISTANT_ACTION_NOT_FOUND')],
      [409, new ConflictException('ASSISTANT_ACTION_EXPIRED')],
      [409, new ConflictException('ASSISTANT_ACTION_NOT_PENDING')],
    ])('answers %s before the stream when the action cannot be confirmed', async (status, error) => {
      chatService.confirm.mockRejectedValueOnce(error)
      const response = await requestAs(app, user, 'post', `/assistant/actions/${ACTION_ID}/confirm`).expect(status)
      expect(response.body.message).toBe(error.message)
    })

    it('cancels as the session user', async () => {
      const response = await requestAs(app, user, 'post', `/assistant/actions/${ACTION_ID}/cancel`).send({ userId: admin.id }).expect(200)
      expect(actionService.cancel).toHaveBeenCalledWith(user.id, ACTION_ID)
      expect(response.body).toEqual(expect.objectContaining({ id: ACTION_ID, status: 'cancelled' }))
    })

    it('answers 404 when cancelling the action of another user', async () => {
      actionService.cancel.mockRejectedValueOnce(new NotFoundException('ASSISTANT_ACTION_NOT_FOUND'))
      await requestAs(app, user, 'post', `/assistant/actions/${ACTION_ID}/cancel`).expect(404)
    })
  })
})
