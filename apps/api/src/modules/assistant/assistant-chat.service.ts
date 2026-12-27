import type { BetaMessage, BetaMessageParam, BetaTool, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable, Logger, Optional } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { AssistantAccountLock } from './assistant-account-lock'
import { AssistantActionService, getOutcomeNote } from './assistant-action.service'
import { AssistantCredential, AssistantKeySource } from './assistant-api-key'
import { AssistantStatus } from './assistant-budget'
import { AssistantClaudeClient, AssistantModelCallError, AssistantModelRequest } from './assistant-claude.client'
import { AssistantContentBlock, AssistantMessageRole } from './assistant-conversation.entity'
import { AssistantConversationService, AssistantMessageInput } from './assistant-conversation.service'
import { NAVIGATE_TOOL, NAVIGATE_TOOL_NAME, resolveNavigation } from './assistant-navigation'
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

export interface ConfirmOptions extends Omit<AnswerOptions, 'text'> {
  actionId: string
}

/**
 * The Claude loop of `POST /assistant/messages`: a manual tool loop on the Messages API, one
 * running answer per account, at most 10 model calls per answer, both limits checked before
 * each call. The key (personal or common) is resolved once per answer and used for all its calls;
 * a refused personal key ends the answer, the common key is never used instead. Never logs the
 * key or the content of the conversation.
 */
@Injectable()
export class AssistantChatService {
  private readonly logger = new Logger(AssistantChatService.name)

  constructor(
    private readonly assistantService: AssistantService,
    private readonly conversationService: AssistantConversationService,
    private readonly actionService: AssistantActionService,
    private readonly claude: AssistantClaudeClient,
    private readonly lock: AssistantAccountLock,
    @Optional() @Inject(ASSISTANT_API_GET) private readonly apiGet: ApiGet = loopbackApiGet,
  ) {}

  async answer(options: AnswerOptions): Promise<void> {
    await this.lock.run(options.userId, () => this.runAnswer(options))
  }

  /**
   * Confirms a pending action of the user (`POST /assistant/actions/:id/confirm`): runs it, sends
   * its final state as an `action` event, then starts a new answer that gives the model the
   * outcome. If a limit is reached, the result is still sent, without a written answer: the
   * model is told with the next message.
   */
  async confirm(options: ConfirmOptions): Promise<void> {
    await this.lock.run(options.userId, () => this.runConfirm(options))
  }

  private async runConfirm({ userId, actionId, session, onStart, emit, signal }: ConfirmOptions): Promise<void> {
    // Atomic: a double click or two tabs cannot run it twice
    const claimed = await this.actionService.claim(userId, actionId)
    onStart()
    // Runs to the end even if the client disconnects: the user confirmed it
    const action = await this.actionService.execute(claimed, session)
    emit({ type: 'action', action })

    const { status, credential } = await this.assistantService.getAccess(userId)
    if (status !== AssistantStatus.AVAILABLE || signal.aborted) {
      // The outcome is added to the next message instead
      if (!signal.aborted) {
        emit(status === AssistantStatus.LIMIT_REACHED ? { type: 'error', code: AssistantErrorCode.LIMIT_REACHED } : { type: 'done' })
      }
      return
    }

    const history = await this.conversationService.getHistory(userId)
    const now = new Date()
    const turn: AssistantMessageInput[] = [
      { role: AssistantMessageRole.USER, content: [{ type: 'text', text: getOutcomeNote(action) }, { type: 'text', text: getDateMessage(now) }] },
    ]
    await this.conversationService.appendMessages(userId, turn)
    await this.actionService.markReported([action.id])
    await this.runModelLoop(userId, credential, [...history, ...turn], session, emit, signal)
  }

  private async runAnswer({ userId, text, session, onStart, emit, signal }: AnswerOptions): Promise<void> {
    const { status, credential } = await this.assistantService.getAccess(userId)
    if (status === AssistantStatus.LIMIT_REACHED) {
      throw new HttpException('ASSISTANT_LIMIT_REACHED', HttpStatus.TOO_MANY_REQUESTS)
    }
    if (status !== AssistantStatus.AVAILABLE) {
      // Disabled, or demo without the assistant: Claude is never called
      throw new ForbiddenException('ASSISTANT_UNAVAILABLE')
    }

    // A new message cancels the pending card. The outcomes the model was not told yet (cancelled,
    // expired, or confirmed without an answer) are added to this message, never to earlier ones.
    const now = new Date()
    const outcomes = await this.actionService.closePendingAndTakeOutcomes(userId, now)
    const history = await this.conversationService.getHistory(userId)
    // Today's date is the last block of the user message, after the cached prefix. A stored user
    // message stays valid even if no answer follows it (disconnect, error, limit): the API merges
    // it with the next user message.
    const turn: AssistantMessageInput[] = [{
      role: AssistantMessageRole.USER,
      content: [{ type: 'text', text }, ...outcomes.notes.map(note => ({ type: 'text', text: note })), { type: 'text', text: getDateMessage(now) }],
    }]
    await this.conversationService.appendMessages(userId, turn)
    await this.actionService.markReported(outcomes.actionIds)
    onStart()
    await this.runModelLoop(userId, credential, [...history, ...turn], session, emit, signal)
  }

  private async runModelLoop(userId: string, credential: AssistantCredential, messages: AssistantMessageInput[], session: AssistantToolSession, emit: AnswerOptions['emit'], signal: AbortSignal): Promise<void> {
    for (let call = 0; call < MAX_MODEL_CALLS_PER_ANSWER; call++) {
      if (signal.aborted) {
        return
      }
      if (!await this.assistantService.canCallModel(userId, credential)) {
        emit({ type: 'error', code: AssistantErrorCode.LIMIT_REACHED })
        return
      }

      let response: BetaMessage
      try {
        response = await this.claude.streamMessage(buildRequest(messages, this.actionService.tools), credential.apiKey, delta => emit({ type: 'text', text: delta }), signal)
      }
      catch (error) {
        await this.recordPartialUsage(userId, credential.source, error, signal)
        if (!signal.aborted) {
          emit({ type: 'error', code: this.handleModelError(error, credential.source) })
        }
        return
      }

      await this.assistantService.recordUsage(userId, response.model, response.usage as MessageUsage, credential.source)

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
        // Write tools only store a proposal: no Lonard data is changed before the user confirms
        const isActionTool = (toolUse: BetaToolUseBlock) => this.actionService.isActionTool(toolUse.name)
        const isNavigateTool = (toolUse: BetaToolUseBlock) => toolUse.name === NAVIGATE_TOOL_NAME
        const [readResults, proposal, navigations] = await Promise.all([
          runToolCalls(this.apiGet, toolUses.filter(toolUse => !isActionTool(toolUse) && !isNavigateTool(toolUse)), session),
          this.actionService.propose(userId, toolUses.filter(isActionTool), session),
          Promise.all(toolUses.filter(isNavigateTool).map(toolUse => resolveNavigation(this.apiGet, toolUse, session))),
        ])
        const resultsById = new Map([...readResults, ...proposal.results, ...navigations.map(({ result }) => result)].map(result => [result.tool_use_id, result]))
        const results = toolUses.map(({ id }) => resultsById.get(id))
        // The calls and their results are stored together, so that the history stays valid
        await this.append(userId, messages, [assistantMessage, { role: AssistantMessageRole.USER, content: toStoredBlocks(results as object[]) }])
        // Only sent in the stream, never stored: reloading the conversation does not navigate again.
        // One page at a time: the last valid destination wins.
        const destination = navigations.findLast(navigation => navigation.destination)?.destination
        if (destination && !signal.aborted) {
          emit({ type: 'navigate', destination })
        }
        if (proposal.action) {
          // The answer ends with the card: no request stays open while the user decides
          emit({ type: 'action', action: proposal.action })
          emit({ type: 'done' })
          return
        }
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
  private async recordPartialUsage(userId: string, keySource: AssistantKeySource, error: unknown, signal: AbortSignal): Promise<void> {
    const partial = error instanceof AssistantModelCallError ? error.partialMessage : undefined
    if (partial) {
      await this.assistantService.recordUsage(userId, partial.model, partial.usage as MessageUsage, keySource)
    }
    else if (signal.aborted) {
      this.logger.warn('Assistant call cancelled before any usage was received: no usage recorded')
    }
  }

  /**
   * Reports a failed model call without its content, and returns the code shown to the user.
   * A personal key that is refused or has no credit is the account's to fix: logged, not sent to Sentry.
   */
  private handleModelError(error: unknown, keySource: AssistantKeySource): AssistantErrorCode {
    error = error instanceof AssistantModelCallError ? error.cause : error
    if (error instanceof Anthropic.APIError) {
      const status = error.status ?? 'none'
      if (keySource === AssistantKeySource.PERSONAL) {
        if (isCreditsExhausted(error)) {
          this.logger.warn(`Anthropic refused a call with a personal key: no credit (status ${status})`)
          return AssistantErrorCode.PERSONAL_KEY_NO_CREDIT
        }
        if (error.status === 401 || error.status === 403) {
          this.logger.warn(`Anthropic refused a personal key (status ${status})`)
          return AssistantErrorCode.PERSONAL_KEY_REFUSED
        }
      }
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
export function buildRequest(messages: AssistantMessageInput[], actionTools: BetaTool[] = []): AssistantModelRequest {
  return {
    model: ASSISTANT_MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    betas: BETAS,
    system: ASSISTANT_SYSTEM_PROMPT,
    tools: [...ASSISTANT_TOOLS, NAVIGATE_TOOL, ...actionTools],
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
