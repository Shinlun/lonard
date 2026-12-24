import type { BetaMessage, BetaMessageParam, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { ConflictException, ForbiddenException, HttpException, HttpStatus, Inject, Injectable, Logger, Optional } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { AssistantStatus } from './assistant-budget'
import { AssistantClaudeClient, AssistantModelCallError, AssistantModelRequest } from './assistant-claude.client'
import { AssistantContentBlock, AssistantMessageRole } from './assistant-conversation.entity'
import { AssistantConversationService, AssistantMessageInput } from './assistant-conversation.service'
import { ASSISTANT_MODEL, MessageUsage } from './assistant-pricing'
import { ASSISTANT_COMPACTION_INSTRUCTIONS, ASSISTANT_SYSTEM_PROMPT, getDateMessage } from './assistant-prompt'
import { ApiGet, ASSISTANT_TOOLS, AssistantToolSession, loopbackApiGet, runToolCalls } from './assistant-tools'
import { AssistantService } from './assistant.service'
import { AssistantErrorCode, AssistantStreamEvent } from './contracts/assistant.contract'

/** Most model calls for one answer (each tool round is one call). */
export const MAX_MODEL_CALLS_PER_ANSWER = 10
/** Compaction starts at this many input tokens, the minimum the API accepts. */
export const COMPACTION_TRIGGER_INPUT_TOKENS = 50_000
const MAX_OUTPUT_TOKENS = 16_000
const BETAS = ['compact-2026-01-12', 'server-side-fallback-2026-07-01']

/** Injection token of the function the tools use to call the API, replaced in tests. */
export const ASSISTANT_API_GET = Symbol('ASSISTANT_API_GET')

/** Stop reasons after which the response is not used: tools are never run from it. */
const ERROR_STOP_REASONS: Partial<Record<NonNullable<BetaMessage['stop_reason']>, AssistantErrorCode>> = {
  refusal: AssistantErrorCode.REFUSAL,
  max_tokens: AssistantErrorCode.TOO_LONG,
  model_context_window_exceeded: AssistantErrorCode.TOO_LONG,
  schema_enforcement_failed: AssistantErrorCode.TOOL_INPUT_FAILED,
}

export interface AnswerOptions {
  userId: string
  text: string
  /** The session of the request, forwarded by the tools to the API routes */
  session: AssistantToolSession
  /** Called once the answer can start: before it, failures are thrown as HTTP errors */
  onStart: () => void
  emit: (event: AssistantStreamEvent) => void
  signal: AbortSignal
}

/**
 * The Claude loop of `POST /assistant/messages`: a manual tool loop on the Messages API, one
 * running answer per account, at most 10 model calls per answer, both limits checked before
 * each call. Never logs the key or the content of the conversation.
 */
@Injectable()
export class AssistantChatService {
  private readonly logger = new Logger(AssistantChatService.name)

  /**
   * Accounts with an answer running. In memory: this holds as long as the API runs as a single
   * process. It also keeps `appendMessages` from running concurrently for one account.
   */
  private readonly runningAnswers = new Set<string>()

  constructor(
    private readonly assistantService: AssistantService,
    private readonly conversationService: AssistantConversationService,
    private readonly claude: AssistantClaudeClient,
    @Optional() @Inject(ASSISTANT_API_GET) private readonly apiGet: ApiGet = loopbackApiGet,
  ) {}

  async answer(options: AnswerOptions): Promise<void> {
    const { userId } = options
    // Taken before any await, so that two requests of one account cannot both pass
    if (this.runningAnswers.has(userId)) {
      throw new ConflictException('ASSISTANT_BUSY')
    }
    this.runningAnswers.add(userId)

    try {
      await this.runAnswer(options)
    }
    finally {
      this.runningAnswers.delete(userId)
    }
  }

  private async runAnswer({ userId, text, session, onStart, emit, signal }: AnswerOptions): Promise<void> {
    const { status } = await this.assistantService.getStatus(userId)
    if (status === AssistantStatus.LIMIT_REACHED) {
      throw new HttpException('ASSISTANT_LIMIT_REACHED', HttpStatus.TOO_MANY_REQUESTS)
    }
    if (status !== AssistantStatus.AVAILABLE) {
      // Disabled or demo: Claude is never called
      throw new ForbiddenException('ASSISTANT_UNAVAILABLE')
    }

    const history = await this.conversationService.getHistory(userId)
    // Today's date is a second block of the user message, after the cached prefix. A stored user
    // message stays valid even if no answer follows it (disconnect, error, limit): the API merges
    // it with the next user message.
    const turn: AssistantMessageInput[] = [
      { role: AssistantMessageRole.USER, content: [{ type: 'text', text }, { type: 'text', text: getDateMessage(new Date()) }] },
    ]
    await this.conversationService.appendMessages(userId, turn)
    const messages = [...history, ...turn]
    onStart()

    for (let call = 0; call < MAX_MODEL_CALLS_PER_ANSWER; call++) {
      if (signal.aborted) {
        return
      }
      if (!await this.assistantService.canCallModel(userId)) {
        emit({ type: 'error', code: AssistantErrorCode.LIMIT_REACHED })
        return
      }

      let response: BetaMessage
      try {
        response = await this.claude.streamMessage(buildRequest(messages), delta => emit({ type: 'text', text: delta }), signal)
      }
      catch (error) {
        await this.recordPartialUsage(userId, error, signal)
        if (!signal.aborted) {
          emit({ type: 'error', code: this.handleModelError(error) })
        }
        return
      }

      await this.assistantService.recordUsage(userId, response.model, response.usage as MessageUsage)

      const assistantMessage: AssistantMessageInput = { role: AssistantMessageRole.ASSISTANT, content: toStoredBlocks(response.content) }
      const toolUses = response.content.filter((block): block is BetaToolUseBlock => block.type === 'tool_use')
      const errorCode = response.stop_reason ? ERROR_STOP_REASONS[response.stop_reason] : undefined

      if (errorCode) {
        // Never run tools from such a response. Their calls still need a result, or the API
        // would reject the conversation on the next message.
        const notRun = toolUses.map(({ id }) => ({ type: 'tool_result', tool_use_id: id, content: 'Not run: the response was interrupted.', is_error: true }))
        await this.append(userId, messages, [assistantMessage, ...(notRun.length ? [{ role: AssistantMessageRole.USER, content: notRun }] : [])])
        emit({ type: 'error', code: errorCode })
        return
      }

      if (response.stop_reason === 'tool_use' && toolUses.length) {
        const results = await runToolCalls(this.apiGet, toolUses, session)
        // The calls and their results are stored together, so that the history stays valid
        await this.append(userId, messages, [assistantMessage, { role: AssistantMessageRole.USER, content: toStoredBlocks(results) }])
        continue
      }

      await this.append(userId, messages, [assistantMessage])
      if (response.stop_reason === 'pause_turn' || response.stop_reason === 'compaction') {
        continue
      }
      emit({ type: 'done' })
      return
    }

    emit({ type: 'error', code: AssistantErrorCode.TOO_MANY_STEPS })
  }

  /** Stores messages and adds them to the request history. Empty messages are rejected by the API: skipped. */
  private async append(userId: string, messages: AssistantMessageInput[], added: AssistantMessageInput[]): Promise<void> {
    const nonEmpty = added.filter(({ content }) => content.length > 0)
    await this.conversationService.appendMessages(userId, nonEmpty)
    messages.push(...nonEmpty)
  }

  /**
   * A call that failed or was cancelled mid-stream is still billed for what it used: its usage
   * is recorded from the partial message, so that both limits count it.
   */
  private async recordPartialUsage(userId: string, error: unknown, signal: AbortSignal): Promise<void> {
    const partial = error instanceof AssistantModelCallError ? error.partialMessage : undefined
    if (partial) {
      await this.assistantService.recordUsage(userId, partial.model, partial.usage as MessageUsage)
    }
    else if (signal.aborted) {
      this.logger.warn('Assistant call cancelled before any usage was received: no usage recorded')
    }
  }

  /** Reports a failed model call without its content, and returns the code shown to the user. */
  private handleModelError(error: unknown): AssistantErrorCode {
    error = error instanceof AssistantModelCallError ? error.cause : error
    if (error instanceof Anthropic.APIError) {
      const status = error.status ?? 'none'
      if (isCreditsExhausted(error)) {
        this.logger.error(`Anthropic refused a call: credits used up (status ${status})`)
        Sentry.captureMessage('Assistant: Anthropic API credits are used up', 'error')
        return AssistantErrorCode.CREDITS_EXHAUSTED
      }
      // Only the status and the type: the message of the error could quote the request
      this.logger.error(`Anthropic call failed (status ${status}, type ${error.type ?? 'unknown'})`)
      Sentry.captureException(new Error(`Assistant: Anthropic call failed (status ${status}, type ${error.type ?? 'unknown'})`))
      return AssistantErrorCode.UNKNOWN
    }
    this.logger.error('Assistant model call failed', error instanceof Error ? error.stack : undefined)
    Sentry.captureException(error)
    return AssistantErrorCode.UNKNOWN
  }
}

/**
 * Credits used up: a 402 `billing_error`, or the 400 Anthropic returns when the credit balance is
 * too low (only its message tells it apart from other invalid requests).
 */
function isCreditsExhausted(error: InstanceType<typeof Anthropic.APIError>): boolean {
  return error.status === 402
    || error.type === 'billing_error'
    || (error.status === 400 && /credit balance/i.test(error.message))
}

/** SDK blocks are stored unchanged, as plain JSON. */
function toStoredBlocks(blocks: readonly object[]): AssistantContentBlock[] {
  return blocks as AssistantContentBlock[]
}

/** The request of each model call. Everything before `messages` is constant, for the prompt cache. */
export function buildRequest(messages: AssistantMessageInput[]): AssistantModelRequest {
  return {
    model: ASSISTANT_MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    betas: BETAS,
    system: ASSISTANT_SYSTEM_PROMPT,
    tools: ASSISTANT_TOOLS,
    // Forcing a tool returns a 400 on this model: `auto`, with strict tools
    tool_choice: { type: 'auto' },
    // Thinking cannot be turned off on this model: effort is the control
    output_config: { effort: 'low' },
    // Caches the longest prefix: tools, system prompt and the conversation so far
    cache_control: { type: 'ephemeral' },
    fallbacks: 'default',
    context_management: {
      edits: [{
        type: 'compact_20260112',
        trigger: { type: 'input_tokens', value: COMPACTION_TRIGGER_INPUT_TOKENS },
        instructions: ASSISTANT_COMPACTION_INSTRUCTIONS,
      }],
    },
    messages: messages as unknown as BetaMessageParam[],
  }
}
