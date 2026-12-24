import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { ConflictException, HttpException, Logger } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { config } from '../../../config/env.config'
import { AssistantChatService, COMPACTION_TRIGGER_INPUT_TOKENS, MAX_MODEL_CALLS_PER_ANSWER } from '../assistant-chat.service'
import { AssistantModelCallError, AssistantModelRequest } from '../assistant-claude.client'
import { AssistantMessageRole } from '../assistant-conversation.entity'
import { AssistantMessageInput } from '../assistant-conversation.service'
import { ASSISTANT_MODEL } from '../assistant-pricing'
import { ASSISTANT_COMPACTION_INSTRUCTIONS, ASSISTANT_SYSTEM_PROMPT } from '../assistant-prompt'
import { ApiGet, ASSISTANT_TOOLS } from '../assistant-tools'
import { AssistantService } from '../assistant.service'
import { AssistantErrorCode, AssistantStreamEvent } from '../contracts/assistant.contract'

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
  let usageRows: { userId: string, createdAt: Date, costUsd: number }[]
  const em = {
    create: (_entity: unknown, data: object) => data,
    persistAndFlush: async (row: (typeof usageRows)[number]) => {
      usageRows.push(row)
    },
    createQueryBuilder: () => ({
      select: () => ({
        where: (where: { createdAt: { $gte: Date, $lt: Date }, userId?: string }) => ({
          execute: async () => ({
            total: usageRows
              .filter(row => row.createdAt >= where.createdAt.$gte && row.createdAt < where.createdAt.$lt && (!where.userId || row.userId === where.userId))
              .reduce((sum, row) => sum + row.costUsd, 0),
          }),
        }),
      }),
    }),
  }
  const assistantService = new AssistantService(em as never)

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
    streamMessage: jest.fn(async (request: AssistantModelRequest, onText: (text: string) => void) => {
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
  const service = new AssistantChatService(assistantService, conversationService as never, claude as never, apiGet)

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
      ...assistant,
    })
    jest.replaceProperty(config, 'env', env)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    setNow('2026-03-15T12:00:00Z')
    mockConfig()
    usageRows = []
    stored = []
    responses = []
    requests = []
    events = []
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
      tools: ASSISTANT_TOOLS,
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
      ['in demo', {}, 'demo'],
      ['without an API key', { anthropicApiKey: undefined }, 'production'],
      ['when disabled', { enabled: false }, 'production'],
    ] as const)('never calls Claude %s', async (_name, assistant, env) => {
      mockConfig(assistant, env)
      await expect(ask('Hello')).rejects.toMatchObject({ status: 403 })
      expect(claude.streamMessage).not.toHaveBeenCalled()
      expect(apiGet).not.toHaveBeenCalled()
    })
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
})
