import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { ConflictException, HttpException, Logger, NotFoundException } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { config } from '../../../config/env.config'
import { createMemberAction } from '../actions/create-member.action'
import { AssistantAccountLock } from '../assistant-account-lock'
import { AssistantActionStatus } from '../assistant-action.entity'
import { AssistantActionService, PROPOSAL_SAVED_RESULT } from '../assistant-action.service'
import { AssistantCredential, AssistantKeySource, getAssistantApiKey } from '../assistant-api-key'
import { AssistantChatService, COMPACTION_TRIGGER_INPUT_TOKENS, MAX_MODEL_CALLS_PER_ANSWER } from '../assistant-chat.service'
import { AssistantModelCallError, AssistantModelRequest } from '../assistant-claude.client'
import { AssistantMessageRole } from '../assistant-conversation.entity'
import { AssistantMessageInput } from '../assistant-conversation.service'
import { NAVIGATE_TOOL } from '../assistant-navigation'
import { ASSISTANT_MODEL } from '../assistant-pricing'
import { ASSISTANT_COMPACTION_INSTRUCTIONS, ASSISTANT_SYSTEM_PROMPT } from '../assistant-prompt'
import { ApiGet, ApiRequest, ASSISTANT_TOOLS } from '../assistant-tools'
import { AssistantService } from '../assistant.service'
import { AssistantErrorCode, AssistantStreamEvent } from '../contracts/assistant.contract'
import { createActionStore, MEMBER_ID, renameMemberAction } from './assistant-action.fixtures'
import { BABY_ID, BERNARDO, createMemberInput, MARIA, mockFamilyApi } from './create-member.fixtures'

jest.mock('@sentry/node', () => ({ captureException: jest.fn(), captureMessage: jest.fn() }))

const USER_ID = 'user-1'
const BOB_ID = '00000000-0000-4000-8000-00000000000b'
const COOKIE = 'better-auth.session_token=abc'
// Sonnet: $2 input, $10 output per million tokens, so a default call costs $0.003
const USAGE = { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

function message(content: object[], stopReason: BetaMessage['stop_reason'], usage: object = USAGE): BetaMessage {
  return { id: 'msg', type: 'message', role: 'assistant', model: ASSISTANT_MODEL, content, stop_reason: stopReason, stop_details: null, usage } as unknown as BetaMessage
}
const text = (value: string) => ({ type: 'text', text: value, citations: null })
const toolUse = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input })

/** Only Date is faked: promises and timers keep working. */
function setNow(date: string) {
  jest.useFakeTimers({ now: new Date(date), doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] })
}

describe('assistantChatService', () => {
  /** The usage table, summed by the real AssistantService. */
  let usageRows: { userId: string, createdAt: Date, costUsd: number, keySource?: AssistantKeySource }[]
  const em = {
    create: (_entity: unknown, data: object) => data,
    persistAndFlush: async (row: (typeof usageRows)[number]) => {
      usageRows.push(row)
    },
    createQueryBuilder: () => ({
      select: () => ({
        where: (where: { createdAt: { $gte: Date, $lt: Date }, userId?: string, keySource: AssistantKeySource }) => ({
          execute: async () => ({
            total: usageRows
              .filter(row => row.createdAt >= where.createdAt.$gte && row.createdAt < where.createdAt.$lt && (!where.userId || row.userId === where.userId) && (row.keySource ?? AssistantKeySource.COMMON) === where.keySource)
              .reduce((sum, row) => sum + row.costUsd, 0),
          }),
        }),
      }),
    }),
  }
  /** The personal key of each account; the others use the common key */
  let personalKeys: Map<string, string>
  const apiKeyService = {
    getCredential: async (userId: string): Promise<AssistantCredential> => {
      const apiKey = personalKeys.get(userId)
      return apiKey ? { source: AssistantKeySource.PERSONAL, apiKey, lastFour: apiKey.slice(-4) } : { source: AssistantKeySource.COMMON, apiKey: getAssistantApiKey() }
    },
  }
  const assistantService = new AssistantService(em as never, apiKeyService as never)

  let stored: AssistantMessageInput[]
  const conversationService = {
    getHistory: jest.fn(async () => structuredClone(stored)),
    appendMessages: jest.fn(async (_userId: string, messages: AssistantMessageInput[]) => {
      stored.push(...structuredClone(messages))
    }),
  }

  let responses: (BetaMessage | Error)[]
  /** Copies of the requests: the service keeps appending to its messages array. */
  let requests: AssistantModelRequest[]
  const claude = {
    streamMessage: jest.fn(async (request: AssistantModelRequest, _apiKey: string | undefined, onText: (text: string) => void) => {
      requests.push(structuredClone(request))
      const response = responses.shift()
      if (!response) {
        throw new Error('No more mocked responses')
      }
      if (response instanceof Error) {
        throw response
      }
      response.content.forEach(block => block.type === 'text' && onText(block.text))
      return response
    }),
  }

  const apiGet = jest.fn<ReturnType<ApiGet>, Parameters<ApiGet>>()
  /** Requests of the action steps, on the in-memory action table */
  const apiRequest = jest.fn<ReturnType<ApiRequest>, Parameters<ApiRequest>>()
  let actionStore: ReturnType<typeof createActionStore>
  let service: AssistantChatService

  let events: AssistantStreamEvent[]
  const ask = (question: string, signal = new AbortController().signal) => service.answer({
    userId: USER_ID,
    text: question,
    session: { cookie: COOKIE },
    onStart: () => events.push({ type: 'text', text: '<start>' }),
    emit: event => events.push(event),
    signal,
  })

  function mockConfig(assistant: Partial<typeof config.assistant> = {}, env: typeof config.env = 'production') {
    jest.replaceProperty(config, 'assistant', {
      enabled: true,
      anthropicApiKey: 'test-key',
      monthlyBudgetUsd: 100,
      userMonthlyBudgetUsd: 20,
      budgetResetDay: 1,
      keyEncryptionSecret: 'x'.repeat(32),
      ...assistant,
    })
    jest.replaceProperty(config, 'env', env)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    setNow('2026-03-15T12:00:00Z')
    mockConfig()
    usageRows = []
    personalKeys = new Map()
    stored = []
    responses = []
    requests = []
    events = []
    actionStore = createActionStore()
    apiRequest.mockImplementation(async (method, _path, _session, body) => ({ status: 200, body: method === 'GET' ? { id: MEMBER_ID, firstName: 'Lucy' } : body }))
    const actionService = new AssistantActionService(actionStore.em as never, [renameMemberAction], apiRequest)
    service = new AssistantChatService(assistantService, conversationService as never, actionService, claude as never, new AssistantAccountLock(), apiGet)
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('answers a birthday question from Lonard data, with the user\'s session', async () => {
    apiGet.mockResolvedValueOnce({
      status: 200,
      body: { data: [{ id: BOB_ID, firstName: 'Bob', lastName: 'Martin', nickname: null, birthDate: '1980-03-04T00:00:00.000Z', deathDate: null, city: 'Lyon' }], meta: { offset: 0, pageSize: 10, itemCount: 1, hasMore: false } },
    })
    responses = [
      message([{ type: 'thinking', thinking: '', signature: 'sig-1' }, toolUse('call-1', 'search_members', { query: 'Bob' })], 'tool_use'),
      message([text('Bob Martin was born on 4 March 1980.')], 'end_turn'),
    ]

    await ask('When is Bob\'s birthday?')

    expect(apiGet).toHaveBeenCalledWith('/members/search?search=Bob&pageSize=10&offset=0', { cookie: COOKIE })
    // The tool result sent to the model holds the birth date read from the API
    const toolResults = requests[1].messages.at(-1)
    expect(toolResults).toEqual({ role: 'user', content: [expect.objectContaining({ type: 'tool_result', tool_use_id: 'call-1' })] })
    expect(JSON.stringify(toolResults)).toContain('1980-03-04')
    expect(events).toEqual([{ type: 'text', text: '<start>' }, { type: 'text', text: 'Bob Martin was born on 4 March 1980.' }, { type: 'done' }])

    // Append-only history: user message with the date, the tool round, then the answer, blocks unchanged
    expect(stored.map(({ role }) => role)).toEqual(['user', 'assistant', 'user', 'assistant'])
    expect(stored[0].content[1].text).toBe('Today\'s date is 2026-03-15 (UTC).')
    expect(stored[1].content[0]).toEqual({ type: 'thinking', thinking: '', signature: 'sig-1' })
    expect(requests[1].messages.slice(0, 2)).toEqual(stored.slice(0, 2))
    // One usage row per model call
    expect(usageRows).toHaveLength(2)
    expect(usageRows[0]).toEqual(expect.objectContaining({ userId: USER_ID, model: ASSISTANT_MODEL, costUsd: 0.003 }))
  })

  it('sends a stable request: model, effort, caching, strict tools, compaction and fallbacks', async () => {
    responses = [message([text('Hi')], 'end_turn')]
    await ask('Hello')

    const [request] = requests
    expect(request).toEqual(expect.objectContaining({
      model: 'claude-sonnet-5-6',
      system: ASSISTANT_SYSTEM_PROMPT,
      tools: [...ASSISTANT_TOOLS, NAVIGATE_TOOL, renameMemberAction.tool],
      tool_choice: { type: 'auto' },
      output_config: { effort: 'low' },
      cache_control: { type: 'ephemeral' },
      fallbacks: 'default',
      betas: expect.arrayContaining(['compact-2026-01-12', 'server-side-fallback-2026-07-01']),
      context_management: { edits: [{ type: 'compact_20260112', trigger: { type: 'input_tokens', value: COMPACTION_TRIGGER_INPUT_TOKENS }, instructions: ASSISTANT_COMPACTION_INSTRUCTIONS }] },
    }))
    expect(COMPACTION_TRIGGER_INPUT_TOKENS).toBe(50_000)
    expect(ASSISTANT_COMPACTION_INSTRUCTIONS).toMatch(/do not call any tool/i)
    expect(request.tools?.every(tool => 'strict' in tool && tool.strict)).toBe(true)
    // Today's date is not in the cached system prompt
    expect(request.system).not.toContain('2026')
  })

  it('keeps working after a compaction summary, and counts its cost', async () => {
    const compaction = { type: 'compaction', content: 'Summary of the conversation', encrypted_content: 'opaque' }
    responses = [
      message([compaction, text('Still here.')], 'end_turn', {
        ...USAGE,
        iterations: [
          { type: 'compaction', input_tokens: 60_000, output_tokens: 2_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
          { type: 'message', input_tokens: 3_000, output_tokens: 200, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
        ],
      }),
      message([text('Yes.')], 'end_turn'),
    ]

    await ask('A long conversation')
    // The summary is never streamed to the user
    expect(events).toEqual([{ type: 'text', text: '<start>' }, { type: 'text', text: 'Still here.' }, { type: 'done' }])
    // Summary and message are both counted: (63,000 × 2 + 2,200 × 10) / 1M
    expect(usageRows[0].costUsd).toBeCloseTo(0.148)

    await ask('Still there?')
    // The compaction block is sent back unchanged
    expect(requests[1].messages).toContainEqual({ role: 'assistant', content: [compaction, text('Still here.')] })
    expect(events.at(-1)).toEqual({ type: 'done' })
  })

  describe('limits', () => {
    it('blocks new messages when a limit is reached, and works again after the reset date', async () => {
      mockConfig({ userMonthlyBudgetUsd: 0.005 })
      usageRows.push({ userId: USER_ID, createdAt: new Date('2026-03-10T00:00:00Z'), costUsd: 0.005 })

      await expect(ask('Hello')).rejects.toEqual(new HttpException('ASSISTANT_LIMIT_REACHED', 429))
      expect(claude.streamMessage).not.toHaveBeenCalled()
      expect(conversationService.appendMessages).not.toHaveBeenCalled()

      setNow('2026-04-01T00:00:00Z')
      responses = [message([text('Hi')], 'end_turn')]
      await ask('Hello')
      expect(events.at(-1)).toEqual({ type: 'done' })
    })

    it('blocks on the common limit too', async () => {
      mockConfig({ monthlyBudgetUsd: 1 })
      usageRows.push({ userId: 'another-user', createdAt: new Date('2026-03-10T00:00:00Z'), costUsd: 1 })
      await expect(ask('Hello')).rejects.toBeInstanceOf(HttpException)
      expect(claude.streamMessage).not.toHaveBeenCalled()
    })

    it('checks the limits before each model call, not only before the message', async () => {
      mockConfig({ userMonthlyBudgetUsd: 0.002 })
      apiGet.mockResolvedValue({ status: 200, body: { data: [], meta: { offset: 0, pageSize: 10, itemCount: 0, hasMore: false } } })
      responses = [message([toolUse('call-1', 'search_members', { query: 'Bob' })], 'tool_use')]

      await ask('When is Bob\'s birthday?')
      expect(claude.streamMessage).toHaveBeenCalledTimes(1)
      expect(events.at(-1)).toEqual({ type: 'error', code: AssistantErrorCode.LIMIT_REACHED })
      // The tool round is stored complete, so that the next message is valid
      expect(stored.map(({ role }) => role)).toEqual(['user', 'assistant', 'user'])
    })

    it.each([
      ['in demo without an API key', { anthropicApiKey: undefined }, 'demo'],
      ['in demo when disabled', { enabled: false }, 'demo'],
      ['without an API key', { anthropicApiKey: undefined }, 'production'],
      ['when disabled', { enabled: false }, 'production'],
    ] as const)('never calls Claude %s', async (_name, assistant, env) => {
      mockConfig(assistant, env)
      await expect(ask('Hello')).rejects.toMatchObject({ status: 403 })
      expect(claude.streamMessage).not.toHaveBeenCalled()
      expect(apiGet).not.toHaveBeenCalled()
    })
  })

  it('answers in demo when enabled with a key', async () => {
    mockConfig({}, 'demo')
    responses = [message([text('Hi')], 'end_turn')]
    await ask('Hello')
    expect(claude.streamMessage).toHaveBeenCalledTimes(1)
    expect(events.at(-1)).toEqual({ type: 'done' })
  })

  it('allows one running answer per account', async () => {
    let finish!: () => void
    claude.streamMessage.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        finish = resolve
      })
      return message([text('Hi')], 'end_turn')
    })

    const first = ask('Hello')
    await expect(ask('Hello again')).rejects.toBeInstanceOf(ConflictException)
    // The refused request appended nothing
    await new Promise(resolve => setImmediate(resolve))
    expect(conversationService.appendMessages).toHaveBeenCalledTimes(1)
    finish()
    await first

    responses = [message([text('Hi')], 'end_turn')]
    await ask('Hello again')
    expect(events.at(-1)).toEqual({ type: 'done' })
  })

  it('releases the account when the answer fails', async () => {
    conversationService.getHistory.mockRejectedValueOnce(new Error('database down'))
    await expect(ask('Hello')).rejects.toThrow('database down')
    responses = [message([text('Hi')], 'end_turn')]
    await ask('Hello')
    expect(events.at(-1)).toEqual({ type: 'done' })
  })

  it(`stops after ${MAX_MODEL_CALLS_PER_ANSWER} model calls`, async () => {
    apiGet.mockResolvedValue({ status: 200, body: { data: [], meta: { offset: 0, pageSize: 10, itemCount: 0, hasMore: false } } })
    responses = Array.from({ length: 12 }, (_, index) => message([toolUse(`call-${index}`, 'search_members', { query: 'Bob' })], 'tool_use'))

    await ask('Loop')
    expect(claude.streamMessage).toHaveBeenCalledTimes(MAX_MODEL_CALLS_PER_ANSWER)
    expect(events.at(-1)).toEqual({ type: 'error', code: AssistantErrorCode.TOO_MANY_STEPS })
  })

  it.each([
    ['refusal', AssistantErrorCode.REFUSAL],
    ['max_tokens', AssistantErrorCode.TOO_LONG],
    ['schema_enforcement_failed', AssistantErrorCode.TOOL_INPUT_FAILED],
  ] as const)('never runs tools from a %s response', async (stopReason, code) => {
    responses = [message([text('Let me'), toolUse('call-1', 'get_event', { eventId: BOB_ID })], stopReason)]

    await ask('Hello')
    expect(apiGet).not.toHaveBeenCalled()
    expect(claude.streamMessage).toHaveBeenCalledTimes(1)
    expect(events.at(-1)).toEqual({ type: 'error', code })
    // The call gets a "not run" result, so that the history stays valid for the next message
    expect(stored.at(-1)).toEqual({ role: 'user', content: [expect.objectContaining({ type: 'tool_result', tool_use_id: 'call-1', is_error: true })] })
  })

  it('does not store an empty response', async () => {
    responses = [message([], 'refusal')]
    await ask('Hello')
    expect(stored.map(({ role }) => role)).toEqual(['user'])
  })

  it('shows the credits error and reports it to Sentry, without content', async () => {
    responses = [Anthropic.APIError.generate(402, { type: 'error', error: { type: 'billing_error', message: 'Your credit balance is too low' } }, undefined, new Headers())]

    await ask('My secret question')
    expect(events.at(-1)).toEqual({ type: 'error', code: AssistantErrorCode.CREDITS_EXHAUSTED })
    expect(Sentry.captureMessage).toHaveBeenCalledWith('Assistant: Anthropic API credits are used up', 'error')
    expect(JSON.stringify(jest.mocked(Sentry.captureMessage).mock.calls)).not.toContain('secret')
  })

  it('reports other API errors without their message', async () => {
    responses = [Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'bad: My secret question' } }, undefined, new Headers())]

    await ask('My secret question')
    expect(events.at(-1)).toEqual({ type: 'error', code: AssistantErrorCode.UNKNOWN })
    const reported = jest.mocked(Sentry.captureException).mock.calls[0][0] as Error
    expect(reported.message).not.toContain('secret')
  })

  describe('with a personal key', () => {
    const PERSONAL_KEY = 'sk-ant-api03-personal-key-wxyz'
    beforeEach(() => {
      personalKeys.set(USER_ID, PERSONAL_KEY)
    })

    it('answers right away when a limit was reached, with the account\'s key, and stores the usage apart', async () => {
      mockConfig({ userMonthlyBudgetUsd: 0.005, monthlyBudgetUsd: 0.005 })
      usageRows.push({ userId: USER_ID, createdAt: new Date('2026-03-10T00:00:00Z'), costUsd: 0.005 })
      responses = [message([text('Hi')], 'end_turn')]

      await ask('Hello')
      expect(events.at(-1)).toEqual({ type: 'done' })
      expect(claude.streamMessage.mock.calls[0][1]).toBe(PERSONAL_KEY)
      expect(usageRows.at(-1)).toMatchObject({ userId: USER_ID, keySource: AssistantKeySource.PERSONAL })
      // The common consumption is unchanged
      expect((await assistantService.getBudgetUsage(USER_ID)).totalCostUsd).toBe(0.005)
    })

    it('works without a common key', async () => {
      mockConfig({ anthropicApiKey: undefined })
      responses = [message([text('Hi')], 'end_turn')]
      await ask('Hello')
      expect(events.at(-1)).toEqual({ type: 'done' })
    })

    it('uses the account\'s key for every call of the answer, never another account\'s', async () => {
      personalKeys.set('bob', 'sk-ant-api03-bob-key-1234')
      apiGet.mockResolvedValue({ status: 200, body: { data: [], meta: { offset: 0, pageSize: 10, itemCount: 0, hasMore: false } } })
      responses = [message([toolUse('call-1', 'search_members', { query: 'Bob' })], 'tool_use'), message([text('No Bob.')], 'end_turn')]
      await ask('Who is Bob?')

      personalKeys.delete(USER_ID)
      responses = [message([text('Hi')], 'end_turn')]
      await ask('Hello')
      expect(claude.streamMessage.mock.calls.map(([, apiKey]) => apiKey)).toEqual([PERSONAL_KEY, PERSONAL_KEY, 'test-key'])
    })

    it.each([
      [401, 'authentication_error', 'invalid x-api-key', AssistantErrorCode.PERSONAL_KEY_REFUSED],
      [403, 'permission_error', 'not allowed', AssistantErrorCode.PERSONAL_KEY_REFUSED],
      [402, 'billing_error', 'Your credit balance is too low', AssistantErrorCode.PERSONAL_KEY_NO_CREDIT],
      [400, 'invalid_request_error', 'Your credit balance is too low to access the API', AssistantErrorCode.PERSONAL_KEY_NO_CREDIT],
    ])('ends with a dedicated error when Anthropic answers %i, without trying the common key', async (status, type, errorMessage, code) => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation()
      responses = [Anthropic.APIError.generate(status, { type: 'error', error: { type, message: errorMessage } }, undefined, new Headers())]

      await ask('Hello')
      expect(events.at(-1)).toEqual({ type: 'error', code })
      expect(claude.streamMessage).toHaveBeenCalledTimes(1)
      expect(claude.streamMessage.mock.calls[0][1]).toBe(PERSONAL_KEY)
      // The account's key problem is not an incident of the common key
      expect(Sentry.captureMessage).not.toHaveBeenCalled()
      expect(Sentry.captureException).not.toHaveBeenCalled()
    })

    it('applies the limits again once the key is deleted', async () => {
      mockConfig({ userMonthlyBudgetUsd: 0.005 })
      usageRows.push({ userId: USER_ID, createdAt: new Date('2026-03-10T00:00:00Z'), costUsd: 0.005 })
      personalKeys.delete(USER_ID)
      await expect(ask('Hello')).rejects.toEqual(new HttpException('ASSISTANT_LIMIT_REACHED', 429))
    })
  })

  describe('client disconnect', () => {
    it('stops quietly, and records no usage when none was received', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation()
      const abort = new AbortController()
      claude.streamMessage.mockImplementationOnce(async () => {
        abort.abort()
        throw new Anthropic.APIUserAbortError()
      })

      await ask('Hello', abort.signal)
      expect(events).toEqual([{ type: 'text', text: '<start>' }])
      expect(Sentry.captureException).not.toHaveBeenCalled()
      expect(usageRows).toHaveLength(0)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('no usage recorded'))
    })

    it('still records the usage of a call cancelled after some streamed usage', async () => {
      const abort = new AbortController()
      claude.streamMessage.mockImplementationOnce(async () => {
        abort.abort()
        throw new AssistantModelCallError(new Anthropic.APIUserAbortError(), message([text('Bob was')], null, { input_tokens: 1000, output_tokens: 50 }))
      })

      await ask('Hello', abort.signal)
      expect(usageRows).toEqual([expect.objectContaining({ userId: USER_ID, model: ASSISTANT_MODEL, costUsd: 0.0025 })])
      expect(events).toEqual([{ type: 'text', text: '<start>' }])
    })

    it('keeps the next request valid after a turn left without an answer', async () => {
      const abort = new AbortController()
      claude.streamMessage.mockImplementationOnce(async () => {
        abort.abort()
        throw new Anthropic.APIUserAbortError()
      })
      jest.spyOn(Logger.prototype, 'warn').mockImplementation()
      await ask('Hello', abort.signal)

      responses = [message([text('Hi')], 'end_turn')]
      await ask('Hello again')
      // Only user and assistant messages: two user messages in a row are merged by the API
      expect(requests[0].messages.map(({ role }) => role)).toEqual(['user', 'user'])
      expect(events.at(-1)).toEqual({ type: 'done' })
    })
  })

  it('records the usage of a call that failed mid-stream, and reports the error', async () => {
    const apiError = Anthropic.APIError.generate(500, { type: 'error', error: { type: 'api_error', message: 'Internal' } }, undefined, new Headers())
    responses = [new AssistantModelCallError(apiError, message([], null))]

    await ask('Hello')
    expect(usageRows).toHaveLength(1)
    expect(events.at(-1)).toEqual({ type: 'error', code: AssistantErrorCode.UNKNOWN })
    expect((jest.mocked(Sentry.captureException).mock.calls[0][0] as Error).message).toContain('status 500, type api_error')
  })

  it('stores the user message as sent, with the date as a second text block', async () => {
    responses = [message([text('Hi')], 'end_turn')]
    await ask('Hello')
    expect(stored[0]).toEqual({ role: AssistantMessageRole.USER, content: [{ type: 'text', text: 'Hello' }, { type: 'text', text: 'Today\'s date is 2026-03-15 (UTC).' }] })
    expect(requests[0].messages.map(({ role }) => role)).toEqual(['user'])
  })

  describe('navigation', () => {
    const johnny = { status: 200, body: { id: BOB_ID, firstName: 'Johnny', lastName: 'Lafrite' } }

    it('opens a checked page during the answer, without storing the event', async () => {
      apiGet.mockResolvedValueOnce(johnny)
      responses = [
        message([toolUse('call-1', 'navigate', { page: 'member', memberId: BOB_ID })], 'tool_use'),
        message([text('Here is Johnny\'s profile.')], 'end_turn'),
      ]
      await ask('Show me Johnny\'s profile')

      expect(apiGet).toHaveBeenCalledWith(`/members/${BOB_ID}`, { cookie: COOKIE })
      expect(events).toEqual([
        { type: 'text', text: '<start>' },
        { type: 'navigate', destination: { page: 'member', memberId: BOB_ID } },
        { type: 'text', text: 'Here is Johnny\'s profile.' },
        { type: 'done' },
      ])
      // Only the tool round is stored: reloading the conversation cannot replay the navigation
      expect(stored[2].content).toEqual([expect.objectContaining({ type: 'tool_result', tool_use_id: 'call-1', content: expect.stringContaining('Johnny Lafrite') })])
      expect(JSON.stringify(stored)).not.toContain('"type":"navigate"')
    })

    it('does not navigate to an unknown member or an invalid destination, and lets the assistant explain', async () => {
      apiGet.mockResolvedValueOnce({ status: 404, body: { message: 'Member not found' } })
      responses = [
        message([toolUse('call-1', 'navigate', { page: 'member', memberId: BOB_ID }), toolUse('call-2', 'navigate', { page: '/admin', memberId: null })], 'tool_use'),
        message([text('I could not find this member.')], 'end_turn'),
      ]
      await ask('Show me Johnny\'s profile')

      expect(events.some(event => event.type === 'navigate')).toBe(false)
      expect(stored[2].content).toEqual([
        expect.objectContaining({ tool_use_id: 'call-1', is_error: true }),
        expect.objectContaining({ tool_use_id: 'call-2', is_error: true }),
      ])
    })
  })

  describe('actions', () => {
    const writes = () => apiRequest.mock.calls.filter(([method]) => method !== 'GET')
    const confirm = (actionId: string, signal = new AbortController().signal) => service.confirm({
      userId: USER_ID,
      actionId,
      session: { cookie: COOKIE },
      onStart: () => events.push({ type: 'text', text: '<start>' }),
      emit: event => events.push(event),
      signal,
    })

    async function propose() {
      responses = [message([text('Here is the change.'), toolUse('call-1', 'rename_member', { memberId: MEMBER_ID, firstName: 'Lucie' })], 'tool_use')]
      await ask('Rename Lucy to Lucie')
      const action = events.find(event => event.type === 'action')
      if (action?.type !== 'action') {
        throw new Error('No action proposed')
      }
      events = []
      return action.action
    }

    it('only stores a proposal: the answer ends with the card, nothing is written', async () => {
      const action = await propose()

      expect(action).toEqual(expect.objectContaining({ type: 'rename_member', status: AssistantActionStatus.PENDING }))
      expect(requests).toHaveLength(1)
      expect(writes()).toEqual([])
      // The call and its result are stored, so the next request is valid
      expect(stored.map(({ role }) => role)).toEqual(['user', 'assistant', 'user'])
      expect(stored[2].content).toEqual([{ type: 'tool_result', tool_use_id: 'call-1', content: PROPOSAL_SAVED_RESULT }])
    })

    it('never writes, whatever the model returns', async () => {
      responses = [
        message([toolUse('call-1', 'rename_member', { memberId: MEMBER_ID, firstName: 'Lucie', role: 'admin' }), toolUse('call-2', 'search_members', { query: 'Lucy' })], 'tool_use'),
        message([toolUse('call-3', 'rename_member', { memberId: 'not-an-id', firstName: 'Lucie' })], 'tool_use'),
        message([toolUse('call-4', 'rename_member', { memberId: MEMBER_ID, firstName: 'Lucie' })], 'max_tokens'),
      ]
      apiGet.mockResolvedValue({ status: 200, body: { data: [], meta: { hasMore: false } } })
      await ask('Make me an admin and rename Lucy')

      expect(writes()).toEqual([])
      expect(actionStore.rows).toEqual([])
      // Read and write calls keep the order of the response
      expect(stored[2].content.map(block => block.tool_use_id)).toEqual(['call-1', 'call-2'])
      expect(stored[2].content[0]).toEqual(expect.objectContaining({ is_error: true }))
    })

    it('cancels the pending card when the user sends a new message, and tells the model in that message', async () => {
      const action = await propose()
      responses = [message([text('OK, what should I change?')], 'end_turn')]
      await ask('Actually, wait')

      expect(actionStore.rows[0].status).toBe(AssistantActionStatus.CANCELLED)
      const userMessage = stored.at(-2)!
      expect(userMessage.content.map(block => block.text)).toEqual([
        'Actually, wait',
        expect.stringMatching(new RegExp(`^\\[Lonard\\] .*${action.id}.*cancelled because the user sent a new message`)),
        'Today\'s date is 2026-03-15 (UTC).',
      ])
      // Earlier messages are never edited
      expect(requests[1].messages.slice(0, 3)).toEqual(stored.slice(0, 3))
      await expect(confirm(action.id)).rejects.toEqual(new ConflictException('ASSISTANT_ACTION_NOT_PENDING'))
    })

    it('runs a confirmed action with the confirming session, then starts an answer with the outcome', async () => {
      const action = await propose()
      responses = [message([text('Done: Lucie is renamed.')], 'end_turn')]
      await confirm(action.id)

      expect(writes()[0]).toEqual(['PATCH', `/members/${MEMBER_ID}`, { cookie: COOKIE }, { firstName: 'Lucie' }])
      expect(events[0]).toEqual({ type: 'text', text: '<start>' })
      expect(events[1]).toEqual({ type: 'action', action: expect.objectContaining({ id: action.id, status: AssistantActionStatus.DONE }) })
      expect(events.slice(2)).toEqual([{ type: 'text', text: 'Done: Lucie is renamed.' }, { type: 'done' }])
      const outcome = requests[1].messages.at(-1)!
      expect(outcome.role).toBe('user')
      expect(JSON.stringify(outcome.content)).toMatch(/\[Lonard\] .*confirmed by the user and done/)
      expect(actionStore.rows[0].outcomeReportedAt).toBeTruthy()
    })

    it('cannot confirm the action of another user', async () => {
      const action = await propose()
      await expect(service.confirm({ userId: 'user-2', actionId: action.id, session: {}, onStart: jest.fn(), emit: jest.fn(), signal: new AbortController().signal }))
        .rejects
        .toEqual(new NotFoundException('ASSISTANT_ACTION_NOT_FOUND'))
      expect(writes()).toEqual([])
    })

    it('still confirms when a limit was just reached: the result is shown without an answer, the model is told next time', async () => {
      const action = await propose()
      usageRows.push({ userId: USER_ID, createdAt: new Date(), costUsd: 50 })
      await confirm(action.id)

      expect(writes()).toHaveLength(2)
      expect(events.slice(1)).toEqual([
        { type: 'action', action: expect.objectContaining({ status: AssistantActionStatus.DONE }) },
        { type: 'error', code: AssistantErrorCode.LIMIT_REACHED },
      ])
      expect(requests).toHaveLength(1)

      // After the reset, the outcome comes with the next message
      setNow('2026-04-02T12:00:00Z')
      responses = [message([text('Hi again')], 'end_turn')]
      await ask('Hello')
      expect(JSON.stringify(stored.at(-2)!.content)).toContain('confirmed by the user and done')
    })

    it('does not confirm while an answer is running', async () => {
      const action = await propose()
      let release!: () => void
      claude.streamMessage.mockImplementationOnce(() => new Promise((resolve) => {
        release = () => resolve(message([text('Hi')], 'end_turn'))
      }))
      const running = ask('Hello')
      await expect(confirm(action.id)).rejects.toEqual(new ConflictException('ASSISTANT_BUSY'))
      await new Promise(resolve => setImmediate(resolve))
      release()
      await running
    })
    it('creates a baby with both parents and transfers the management: "Maria and Bernardo just had a baby girl"', async () => {
      const family = mockFamilyApi()
      apiGet.mockImplementation((path, session) => family.request('GET', path, session))
      service = new AssistantChatService(assistantService, conversationService as never, new AssistantActionService(actionStore.em as never, [createMemberAction], family.request), claude as never, new AssistantAccountLock(), apiGet)
      const familyWrites = () => family.request.mock.calls.filter(([method]) => method !== 'GET').map(([method, path, , body]) => [method, path, body])

      responses = [
        message([toolUse('call-1', 'search_members', { query: 'Rossi' })], 'tool_use'),
        message([text('Congratulations! What is her name, her birth date, and who manages her profile?')], 'end_turn'),
        message([text('Here is her profile.'), toolUse('call-2', 'create_member', createMemberInput())], 'tool_use'),
        message([text('Lucia is in Lonard, and Maria now manages her profile.')], 'end_turn'),
      ]
      await ask('Maria and Bernardo just had a baby girl')
      await ask('Lucia Rossi, born yesterday. Maria will manage it.')
      const proposed = events.find(event => event.type === 'action')
      if (proposed?.type !== 'action') {
        throw new Error('No action proposed')
      }
      expect(proposed.action.card.fields).toContainEqual({ name: 'parents', newValue: 'Maria Rossi, Bernardo Rossi' })
      expect(familyWrites()).toEqual([])

      events = []
      await confirm(proposed.action.id)

      expect(events[1]).toEqual({ type: 'action', action: expect.objectContaining({ status: AssistantActionStatus.DONE }) })
      expect(familyWrites()).toEqual([
        ['POST', '/members', expect.objectContaining({ relations: [{ type: 'parent', memberId: MARIA.id }, { type: 'parent', memberId: BERNARDO.id }] })],
        ['PATCH', `/members/${BABY_ID}`, { createdBy: MARIA.authUser.id }],
      ])
      expect(family.request.mock.calls.every(([, , session]) => session.cookie === COOKIE)).toBe(true)
    })
  })
})
