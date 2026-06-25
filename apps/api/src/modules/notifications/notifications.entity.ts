import { Entity, Enum, ManyToOne, PrimaryKey, Property } from '@mikro-orm/core'
import { Member } from '../members/members.entity'

export enum NotificationType {
  NEW_COMMENT = 'NEW_COMMENT',
  NEW_REACTION = 'NEW_REACTION',
  MENTIONED_IN_COMMENT = 'MENTIONED_IN_COMMENT',
  MENTIONED_IN_POST = 'MENTIONED_IN_POST',
  MENTIONED_IN_EVENT = 'MENTIONED_IN_EVENT',
  INVITED_TO_EVENT = 'INVITED_TO_EVENT',
}

@Entity({ tableName: 'notification' })
export class Notification {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Enum(() => NotificationType)
  type!: NotificationType

  @Property({ fieldName: 'targetId' })
  targetId!: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date(), nullable: true })
  updatedAt: Date | null = null

  @Property({ fieldName: 'archivedAt', nullable: true })
  archivedAt: Date | null = null

  @ManyToOne(() => Member, { fieldName: 'memberId', deleteRule: 'cascade' })
  member!: Member
}
