import { Entity, Enum, Index, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'

export enum RelationType {
  PARENT = 'parent',
  SPOUSE = 'spouse',
  PARTNER = 'partner',
}

@Entity({ tableName: 'relation' })
@Unique({ properties: ['user1', 'user2'] })
export class Relation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Enum(() => RelationType)
  type!: RelationType

  @ManyToOne(() => User, { fieldName: 'user1Id' })
  @Index()
  user1!: User

  @ManyToOne(() => User, { fieldName: 'user2Id' })
  @Index()
  user2!: User

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}
