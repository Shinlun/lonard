import { Entity, Enum, Index, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'

export enum RelationType {
  PARENT = 'parent',
  SPOUSE = 'spouse',
  PARTNER = 'partner',
}

@Entity({ tableName: 'relation' })
export class Relation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Enum(() => RelationType)
  type!: RelationType

  @ManyToOne(() => User, { fieldName: 'userId' })
  @Index()
  user!: User

  @ManyToOne(() => User, { fieldName: 'targetUserId' })
  @Index()
  targetUser!: User

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}
