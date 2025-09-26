import { Entity, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'

@Entity({ tableName: 'post' })
export class Post {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  title!: string

  @Property({ type: 'text' })
  content!: string

  @ManyToOne(() => User, { fieldName: 'authorId', deleteRule: 'set null', nullable: true })
  author!: User
}
