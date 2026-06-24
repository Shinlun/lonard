import { Collection, Entity, Enum, Index, ManyToMany, ManyToOne, OneToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { Member } from '../members/members.entity'
import { Post } from '../posts/entities/posts.entity'
import { Relation } from '../relations/relations.entity'

export interface EventRecurrence {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  interval?: number
  count?: number
  until?: Date
  byweekday?: number[]
}

export enum EventType {
  BIRTHDAY = 'BIRTHDAY',
  EVENT = 'EVENT',
  ANNIVERSARY = 'ANNIVERSARY',
}

@Entity({ tableName: 'event' })
export class Event {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  @Index()
  title!: string

  @Property({ type: 'text', nullable: true })
  description: string | null = null

  @Property({ fieldName: 'startDate' })
  startDate!: Date

  @Property({ fieldName: 'endDate' })
  endDate!: Date

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ type: 'boolean', default: false })
  allDay: boolean = false

  @Enum({ items: () => EventType, default: EventType.EVENT })
  type!: EventType

  @Property({ type: 'jsonb', nullable: true })
  recurrence: EventRecurrence | null = null

  @Property({ type: 'boolean', default: true })
  public: boolean = true

  @ManyToOne(() => Member, { fieldName: 'memberId', deleteRule: 'cascade' })
  createdBy!: Member

  @ManyToOne(() => Relation, { fieldName: 'relationId', nullable: true, deleteRule: 'set null' })
  relation: Relation | null = null

  @OneToOne(() => Post, post => post.event, { owner: true, fieldName: 'postId', nullable: true, deleteRule: 'cascade' })
  post: Post | null = null

  @ManyToMany(() => Member)
  guests = new Collection<Member>(this)
}
