import { Collection, Entity, Enum, Index, ManyToOne, OneToMany, OneToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'

/**
 * A Claude content block, stored exactly as the Messages API returned or received it
 * (text, thinking, tool_use, tool_result, compaction...). It is sent back unchanged.
 */
export type AssistantContentBlock = { type: string } & Record<string, unknown>

export enum AssistantMessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  /** Mid-conversation operator message (today's date): sent to the model, never displayed */
  SYSTEM = 'system',
}

/**
 * The only conversation of an account. It expires as a whole 30 days after `lastMessageAt`:
 * history is append-only, editing or trimming old messages can make the API reject it.
 */
@Entity({ tableName: 'assistant_conversation' })
export class AssistantConversation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @OneToOne(() => User, { owner: true, fieldName: 'userId', deleteRule: 'cascade' })
  user!: User

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'lastMessageAt' })
  @Index()
  lastMessageAt: Date = new Date()

  @OneToMany(() => AssistantMessage, message => message.conversation, { orderBy: { position: 'asc' } })
  messages = new Collection<AssistantMessage>(this)
}

/** One message of a conversation, in the order it was sent to the model (`position`). */
@Entity({ tableName: 'assistant_message' })
@Unique({ properties: ['conversation', 'position'] })
export class AssistantMessage {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @ManyToOne(() => AssistantConversation, { fieldName: 'conversationId', deleteRule: 'cascade' })
  conversation!: AssistantConversation

  @Property({ type: 'integer' })
  position!: number

  @Enum({ items: () => AssistantMessageRole })
  role!: AssistantMessageRole

  @Property({ type: 'jsonb' })
  content!: AssistantContentBlock[]

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()
}
