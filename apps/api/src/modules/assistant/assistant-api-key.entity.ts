import { Entity, OneToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'

/**
 * The personal Anthropic key of an account, deleted with it. Only encrypted (`encryptApiKey`):
 * no route returns it, only its last four characters.
 */
@Entity({ tableName: 'assistant_api_key' })
export class AssistantApiKey {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @OneToOne(() => User, { owner: true, fieldName: 'userId', deleteRule: 'cascade' })
  user!: User

  @Property({ fieldName: 'encryptedKey', type: 'text', hidden: true })
  encryptedKey!: string

  @Property({ fieldName: 'lastFour', length: 4 })
  lastFour!: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()
}
