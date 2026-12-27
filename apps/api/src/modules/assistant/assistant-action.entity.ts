import { Entity, Enum, Index, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'
import { AssistantConversation } from './assistant-conversation.entity'

export enum AssistantActionStatus {
  /** Waiting for the user's confirmation */
  PENDING = 'pending',
  /** Confirmed, its steps are running */
  RUNNING = 'running',
  DONE = 'done',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  FAILED = 'failed',
}

/** Why an action ended without being done. */
export enum AssistantActionReason {
  /** The user clicked "Cancel" */
  CANCELLED_BY_USER = 'cancelled_by_user',
  /** The user sent a new message, or the assistant proposed another action */
  REPLACED = 'replaced',
  /** The data shown on the card changed before the confirmation: nothing was run */
  DATA_CHANGED = 'data_changed',
  /** A step failed: the steps before it are done, the ones after it were not run */
  STEP_FAILED = 'step_failed',
}

export enum AssistantActionStepStatus {
  DONE = 'done',
  FAILED = 'failed',
  NOT_RUN = 'not_run',
}

/** What the user confirms. Built from the validated payload and the data read from the API, never from model text. */
export interface AssistantActionCard {
  /** Shown with a destructive style (deletions) */
  isDestructive: boolean
  /** Fields of the change: `oldValue` is set for edits, `newValue` is null for deletions */
  fields: { name: string, oldValue?: string | null, newValue: string | null }[]
  /** What else will be deleted with it */
  alsoDeleted: string[]
}

export enum AssistantActionLinkType {
  MEMBER = 'member',
}

/** What a done step created, that the card offers to open. */
export interface AssistantActionLink {
  type: AssistantActionLinkType
  id: string
}

export interface AssistantActionStepResult {
  name: string
  status: AssistantActionStepStatus
  /** Error code or message returned by the API, for a failed step */
  error?: string
  /** What the step created, for a done step */
  link?: AssistantActionLink
}

/**
 * A change proposed by the assistant, run only when the user confirms it. The model never
 * writes Lonard data: its write tools only store one of these.
 */
@Entity({ tableName: 'assistant_action' })
@Index({ properties: ['user', 'status'] })
export class AssistantAction {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @ManyToOne(() => User, { fieldName: 'userId', deleteRule: 'cascade' })
  user!: User

  /** Deleting the conversation deletes its actions: a pending card can no longer be confirmed. */
  @ManyToOne(() => AssistantConversation, { fieldName: 'conversationId', deleteRule: 'cascade' })
  conversation!: AssistantConversation

  /** Id of the model's tool call that proposed it */
  @Property({ fieldName: 'toolUseId' })
  toolUseId!: string

  /** Action type, also the name of its tool */
  @Property()
  type!: string

  /** The validated payload: the steps run from it, never from model text */
  @Property({ type: 'jsonb' })
  payload!: Record<string, unknown>

  @Property({ type: 'jsonb' })
  card!: AssistantActionCard

  /** The data the card was built from, read again on confirmation to detect changes */
  @Property({ type: 'jsonb', nullable: true })
  snapshot?: unknown

  @Enum({ items: () => AssistantActionStatus })
  status: AssistantActionStatus = AssistantActionStatus.PENDING

  @Enum({ items: () => AssistantActionReason, nullable: true })
  reason?: AssistantActionReason | null

  @Property({ type: 'jsonb' })
  steps: AssistantActionStepResult[] = []

  @Property({ fieldName: 'expiresAt' })
  expiresAt!: Date

  /** When the model was given the final status. Null while it still has to be told. */
  @Property({ fieldName: 'outcomeReportedAt', nullable: true })
  outcomeReportedAt?: Date | null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt' })
  updatedAt: Date = new Date()
}
