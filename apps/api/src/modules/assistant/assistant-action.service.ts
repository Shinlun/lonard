import type { BetaTool, BetaToolResultBlockParam, BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { isDeepStrictEqual } from 'node:util'
import { EntityManager } from '@mikro-orm/postgresql'
import { ConflictException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common'
import { addMinutes } from 'date-fns'
import { ASSISTANT_ACTION_DEFINITIONS } from './assistant-action-definitions'
import { AssistantAction, AssistantActionLink, AssistantActionReason, AssistantActionStatus, AssistantActionStepResult, AssistantActionStepStatus } from './assistant-action.entity'
import { assertNoForbiddenFields, AssistantActionDefinition, AssistantActionStep, AssistantActionStepError, createActionApi } from './assistant-actions'
import { AssistantConversation } from './assistant-conversation.entity'
import { ASSISTANT_NOTE_PREFIX } from './assistant-prompt'
import { ApiRequest, AssistantToolError, AssistantToolSession, loopbackApiRequest } from './assistant-tools'
import { AssistantActionDto } from './contracts/assistant.contract'

/** A pending card expires this many minutes after it was proposed. */
export const ACTION_EXPIRY_MINUTES = 15

/** Injection token of the action definitions, replaced in tests. */
export const ASSISTANT_ACTIONS = Symbol('ASSISTANT_ACTIONS')
/** Injection token of the function the steps use to call the API, replaced in tests. */
export const ASSISTANT_API_REQUEST = Symbol('ASSISTANT_API_REQUEST')

export const PROPOSAL_SAVED_RESULT = 'Saved. The user now sees a card with this change and its "Confirm" and "Cancel" buttons. Nothing is changed until they click "Confirm". Lonard will tell you the outcome.'
const ONE_PROPOSAL_RESULT = 'Not saved: only one change can be proposed at a time. Another one was proposed in the same response.'

const FINAL_STATUSES = [AssistantActionStatus.DONE, AssistantActionStatus.CANCELLED, AssistantActionStatus.EXPIRED, AssistantActionStatus.FAILED]

export interface ProposalResult {
  results: BetaToolResultBlockParam[]
  /** The proposal saved from these calls, if any: the answer ends with its card. */
  action?: AssistantActionDto
}

/**
 * Proposals of the assistant: stored by its write tools, run only when the user confirms them.
 * Every method takes the session user's id, and only reaches that user's actions.
 */
@Injectable()
export class AssistantActionService {
  private readonly logger = new Logger(AssistantActionService.name)
  private readonly definitions: Map<string, AssistantActionDefinition>

  constructor(
    private readonly em: EntityManager,
    @Optional() @Inject(ASSISTANT_ACTIONS) definitions: AssistantActionDefinition[] = ASSISTANT_ACTION_DEFINITIONS,
    @Optional() @Inject(ASSISTANT_API_REQUEST) private readonly apiRequest: ApiRequest = loopbackApiRequest,
  ) {
    this.definitions = new Map(definitions.map(definition => [definition.tool.name, definition]))
  }

  /** The write tools, one per action type, in a fixed order. */
  get tools(): BetaTool[] {
    return [...this.definitions.values()].map(({ tool }) => tool)
  }

  isActionTool(name: string): boolean {
    return this.definitions.has(name)
  }

  /**
   * Stores the first valid proposal of these write tool calls, replacing the pending one.
   * Never writes Lonard data. An invalid call gets an `is_error` result the model can fix;
   * other calls after a saved one are refused, since only one card can be pending.
   */
  async propose(userId: string, toolUses: BetaToolUseBlock[], session: AssistantToolSession, now = new Date()): Promise<ProposalResult> {
    const results: BetaToolResultBlockParam[] = []
    let action: AssistantAction | undefined

    for (const toolUse of toolUses) {
      if (action) {
        results.push({ type: 'tool_result', tool_use_id: toolUse.id, content: ONE_PROPOSAL_RESULT, is_error: true })
        continue
      }
      try {
        action = await this.saveProposal(userId, toolUse, session, now)
        results.push({ type: 'tool_result', tool_use_id: toolUse.id, content: PROPOSAL_SAVED_RESULT })
      }
      catch (error) {
        if (!(error instanceof AssistantToolError)) {
          this.logger.error(`Assistant proposal ${toolUse.name} failed`, error instanceof Error ? error.stack : undefined)
        }
        const message = error instanceof AssistantToolError ? error.message : 'Lonard could not prepare this change. Try again later.'
        results.push({ type: 'tool_result', tool_use_id: toolUse.id, content: message, is_error: true })
      }
    }
    return { results, action: action && toActionDto(action) }
  }

  private async saveProposal(userId: string, toolUse: BetaToolUseBlock, session: AssistantToolSession, now: Date): Promise<AssistantAction> {
    const definition = this.definitions.get(toolUse.name)
    if (!definition) {
      throw new AssistantToolError(`Unknown tool ${toolUse.name}.`)
    }
    assertNoForbiddenFields(toolUse.input)
    const parsed = definition.payloadSchema.safeParse(toolUse.input)
    if (!parsed.success) {
      throw new AssistantToolError(`Invalid input: ${parsed.error.issues.map(issue => `${issue.path.join('.')} ${issue.message}`).join('; ')}`)
    }
    // The card comes from the validated payload and the data read with the user's rights
    const { card, snapshot } = await definition.prepare(parsed.data, createActionApi(this.apiRequest, session))

    // The user message of this answer is already stored, so the conversation exists
    const conversation = await this.em.findOneOrFail(AssistantConversation, { user: userId })
    await this.replacePending(userId, now, true)
    const action = this.em.create(AssistantAction, {
      user: userId,
      conversation,
      toolUseId: toolUse.id,
      type: toolUse.name,
      payload: parsed.data as Record<string, unknown>,
      card,
      snapshot: snapshot ?? null,
      status: AssistantActionStatus.PENDING,
      steps: [],
      expiresAt: addMinutes(now, ACTION_EXPIRY_MINUTES),
      createdAt: now,
      updatedAt: now,
    })
    await this.em.persistAndFlush(action)
    return action
  }

  /**
   * Ends the pending card of the user: expired if past its expiry, cancelled otherwise.
   * `isReported`: the model already knows (it proposed the replacement itself).
   */
  private async replacePending(userId: string, now: Date, isReported: boolean): Promise<void> {
    const pending = { user: userId, status: AssistantActionStatus.PENDING }
    const outcomeReportedAt = isReported ? now : null
    await this.em.nativeUpdate(AssistantAction, { ...pending, expiresAt: { $lte: now } }, { status: AssistantActionStatus.EXPIRED, outcomeReportedAt, updatedAt: now })
    await this.em.nativeUpdate(AssistantAction, pending, { status: AssistantActionStatus.CANCELLED, reason: AssistantActionReason.REPLACED, outcomeReportedAt, updatedAt: now })
  }

  /**
   * Called when the user sends a message: cancels (or expires) the pending card, then returns the
   * outcomes the model was not told yet, as notes for the user message. Call `markReported`
   * once they are stored.
   */
  async closePendingAndTakeOutcomes(userId: string, now = new Date()): Promise<{ notes: string[], actionIds: string[] }> {
    await this.replacePending(userId, now, false)
    const actions = await this.em.find(
      AssistantAction,
      { user: userId, status: { $in: FINAL_STATUSES }, outcomeReportedAt: null },
      { orderBy: { createdAt: 'asc' } },
    )
    return { notes: actions.map(getOutcomeNote), actionIds: actions.map(({ id }) => id) }
  }

  async markReported(actionIds: string[], now = new Date()): Promise<void> {
    if (actionIds.length) {
      await this.em.nativeUpdate(AssistantAction, { id: { $in: actionIds } }, { outcomeReportedAt: now })
    }
  }

  /**
   * Moves a pending action of the user to `running`, atomically: of two concurrent
   * confirmations, only one gets it. Throws 404 for an action of another user, 409 otherwise.
   */
  async claim(userId: string, actionId: string, now = new Date()): Promise<AssistantAction> {
    const count = await this.em.nativeUpdate(
      AssistantAction,
      { id: actionId, user: userId, status: AssistantActionStatus.PENDING, expiresAt: { $gt: now } },
      { status: AssistantActionStatus.RUNNING, updatedAt: now },
    )
    if (count !== 1) {
      throw await this.notPendingError(userId, actionId, now)
    }
    return this.em.findOneOrFail(AssistantAction, { id: actionId, user: userId }, { refresh: true })
  }

  /** Cancels a pending action of the user (the "Cancel" button). The model is told on the next message. */
  async cancel(userId: string, actionId: string, now = new Date()): Promise<AssistantActionDto> {
    const count = await this.em.nativeUpdate(
      AssistantAction,
      { id: actionId, user: userId, status: AssistantActionStatus.PENDING, expiresAt: { $gt: now } },
      { status: AssistantActionStatus.CANCELLED, reason: AssistantActionReason.CANCELLED_BY_USER, updatedAt: now },
    )
    if (count !== 1) {
      throw await this.notPendingError(userId, actionId, now)
    }
    return toActionDto(await this.em.findOneOrFail(AssistantAction, { id: actionId, user: userId }, { refresh: true }))
  }

  private async notPendingError(userId: string, actionId: string, now: Date): Promise<Error> {
    const action = await this.em.findOne(AssistantAction, { id: actionId, user: userId }, { refresh: true })
    if (!action) {
      return new NotFoundException('ASSISTANT_ACTION_NOT_FOUND')
    }
    const isExpired = action.status === AssistantActionStatus.PENDING && action.expiresAt <= now
    if (isExpired) {
      await this.em.nativeUpdate(AssistantAction, { id: actionId, status: AssistantActionStatus.PENDING }, { status: AssistantActionStatus.EXPIRED, updatedAt: now })
    }
    if (isExpired || action.status === AssistantActionStatus.EXPIRED) {
      return new ConflictException('ASSISTANT_ACTION_EXPIRED')
    }
    return new ConflictException('ASSISTANT_ACTION_NOT_PENDING')
  }

  /**
   * Runs a claimed action with the session of the confirming request. Refuses if the data shown
   * on the card changed. Each step result is stored as soon as it is known, so that a partial
   * failure is reported accurately. Never throws: a failure is the action's final status.
   */
  async execute(action: AssistantAction, session: AssistantToolSession): Promise<AssistantActionDto> {
    const definition = this.definitions.get(action.type)
    const notRun = (names: string[]): AssistantActionStepResult[] => names.map(name => ({ name, status: AssistantActionStepStatus.NOT_RUN }))
    const stepNames = definition?.steps.map(({ name }) => name) ?? []
    const parsed = definition?.payloadSchema.safeParse(action.payload)
    if (!definition || !parsed?.success) {
      this.logger.error(`Assistant action ${action.id} of type ${action.type} cannot be run: unknown type or invalid payload`)
      return this.finish(action, AssistantActionStatus.FAILED, AssistantActionReason.STEP_FAILED, notRun(stepNames))
    }
    const payload = parsed.data
    const api = createActionApi(this.apiRequest, session)

    if (!await this.isUnchanged(definition, payload, action, api)) {
      return this.finish(action, AssistantActionStatus.FAILED, AssistantActionReason.DATA_CHANGED, notRun(stepNames))
    }

    const steps: AssistantActionStepResult[] = []
    const outputs: Record<string, unknown> = {}
    for (const [index, step] of definition.steps.entries()) {
      try {
        const output = await step.run(payload, api, outputs)
        outputs[step.name] = output
        const link = getStepLink(step, output)
        steps.push({ name: step.name, status: AssistantActionStepStatus.DONE, ...(link ? { link } : {}) })
        await this.saveSteps(action, [...steps, ...notRun(stepNames.slice(index + 1))])
      }
      catch (error) {
        if (!(error instanceof AssistantActionStepError)) {
          this.logger.error(`Assistant action ${action.id}: step ${step.name} failed`, error instanceof Error ? error.stack : undefined)
        }
        steps.push({ name: step.name, status: AssistantActionStepStatus.FAILED, error: error instanceof AssistantActionStepError ? error.message : 'UNKNOWN_ERROR' })
        return this.finish(action, AssistantActionStatus.FAILED, AssistantActionReason.STEP_FAILED, [...steps, ...notRun(stepNames.slice(index + 1))])
      }
    }
    return this.finish(action, AssistantActionStatus.DONE, null, steps)
  }

  /** Reads the data again: a change, or an error reading it (deleted, access lost), refuses the action. */
  private async isUnchanged(definition: AssistantActionDefinition, payload: Record<string, unknown>, action: AssistantAction, api: ReturnType<typeof createActionApi>): Promise<boolean> {
    try {
      const { snapshot } = await definition.prepare(payload, api)
      return isDeepStrictEqual(toJson(snapshot), toJson(action.snapshot))
    }
    catch (error) {
      if (!(error instanceof AssistantToolError) && !(error instanceof AssistantActionStepError)) {
        this.logger.error(`Assistant action ${action.id}: reading its data failed`, error instanceof Error ? error.stack : undefined)
      }
      return false
    }
  }

  private async saveSteps(action: AssistantAction, steps: AssistantActionStepResult[]): Promise<void> {
    await this.em.nativeUpdate(AssistantAction, { id: action.id }, { steps, updatedAt: new Date() })
  }

  private async finish(action: AssistantAction, status: AssistantActionStatus, reason: AssistantActionReason | null, steps: AssistantActionStepResult[]): Promise<AssistantActionDto> {
    const updatedAt = new Date()
    await this.em.nativeUpdate(AssistantAction, { id: action.id }, { status, reason, steps, updatedAt })
    return toActionDto({ ...action, status, reason, steps })
  }
}

/** The link of a done step. A step whose output has no usable link stays done, without one. */
function getStepLink(step: AssistantActionStep, output: unknown): AssistantActionLink | null {
  try {
    return step.link?.(output) ?? null
  }
  catch {
    return null
  }
}

/** As stored in jsonb: dates as strings, no undefined fields. Key order does not matter to the comparison. */
function toJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value ?? null))
}

export function toActionDto(action: Pick<AssistantAction, 'id' | 'type' | 'status' | 'reason' | 'card' | 'steps' | 'expiresAt' | 'createdAt'>): AssistantActionDto {
  return {
    id: action.id,
    type: action.type,
    status: action.status,
    reason: action.reason ?? null,
    card: action.card,
    steps: action.steps,
    expiresAt: action.expiresAt,
    createdAt: action.createdAt,
  }
}

/** The outcome of an action, for the model. Built from the stored status only, never from data written by members. */
export function getOutcomeNote(action: Pick<AssistantAction, 'id' | 'type' | 'status' | 'reason' | 'steps'>): string {
  const subject = `${ASSISTANT_NOTE_PREFIX}The change you proposed (${action.type}, action ${action.id})`
  const steps = action.steps.map(({ name, status, error }) => `${name}: ${status}${error ? ` (${error})` : ''}`).join(', ')
  switch (action.status) {
    case AssistantActionStatus.DONE:
      return `${subject} was confirmed by the user and done. Steps: ${steps}.`
    case AssistantActionStatus.CANCELLED:
      return action.reason === AssistantActionReason.REPLACED
        ? `${subject} was cancelled because the user sent a new message: nothing was changed. Propose it again if it is still wanted.`
        : `${subject} was cancelled by the user: nothing was changed.`
    case AssistantActionStatus.EXPIRED:
      return `${subject} expired before the user confirmed it: nothing was changed.`
    case AssistantActionStatus.FAILED:
      return action.reason === AssistantActionReason.DATA_CHANGED
        ? `${subject} was confirmed, but the data changed since the card was shown, so nothing was changed. Read the data again and propose a new change if it is still wanted.`
        : `${subject} was confirmed but failed. Tell the user exactly what was done and what was not. Steps: ${steps}.`
    default:
      return `${subject} is ${action.status}.`
  }
}
