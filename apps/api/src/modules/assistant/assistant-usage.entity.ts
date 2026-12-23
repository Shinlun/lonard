import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/core'

/**
 * One row per Claude model call. `userId` is not a foreign key on purpose: the rows are kept
 * when the conversation or the account is deleted, otherwise the common total would go down.
 */
@Entity({ tableName: 'assistant_usage' })
@Index({ properties: ['userId', 'createdAt'] })
export class AssistantUsage {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ fieldName: 'userId', type: 'uuid' })
  userId!: string

  @Property({ fieldName: 'createdAt' })
  @Index()
  createdAt: Date = new Date()

  @Property()
  model!: string

  @Property({ fieldName: 'inputTokens', type: 'integer' })
  inputTokens!: number

  @Property({ fieldName: 'outputTokens', type: 'integer' })
  outputTokens!: number

  @Property({ fieldName: 'cacheCreationInputTokens', type: 'integer' })
  cacheCreationInputTokens!: number

  @Property({ fieldName: 'cacheReadInputTokens', type: 'integer' })
  cacheReadInputTokens!: number

  @Property({ fieldName: 'costUsd', type: 'double' })
  costUsd!: number
}
