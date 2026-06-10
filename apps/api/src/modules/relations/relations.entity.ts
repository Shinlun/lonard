import { Entity, Enum, Index, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { Member } from '../members/members.entity'

export enum RelationType {
  PARENT = 'parent',
  SPOUSE = 'spouse',
  PARTNER = 'partner',
}

@Entity({ tableName: 'relation' })
@Unique({ properties: ['member1', 'member2'] })
export class Relation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ type: 'uuid', fieldName: 'legacy_id', nullable: true })
  @Unique()
  @Index()
  legacyId: string | null = null

  @Enum(() => RelationType)
  type!: RelationType

  @ManyToOne(() => Member, { fieldName: 'member1Id', deleteRule: 'cascade' })
  @Index()
  member1!: Member

  @ManyToOne(() => Member, { fieldName: 'member2Id', deleteRule: 'cascade' })
  @Index()
  member2!: Member

  @Property({ fieldName: 'startedAt', nullable: true })
  startedAt: Date | null = null

  @Property({ fieldName: 'endedAt', nullable: true })
  endedAt: Date | null = null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}
