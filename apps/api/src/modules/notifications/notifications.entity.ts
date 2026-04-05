import { Entity, PrimaryKey, Property } from '@mikro-orm/core'

export enum NotificationType {
  NEW_COMMENT = 'NEW_COMMENT',
  NEW_REACTION = 'NEW_REACTION',
  MENTIONED_IN_COMMENT = 'MENTIONED_IN_COMMENT',
  MENTIONED_IN_POST = 'MENTIONED_IN_POST',
  MENTIONED_IN_EVENT = 'MENTIONED_IN_EVENT',
}

@Entity({ tableName: 'notification' })
export class Notification {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  type!: NotificationType

  @Property()
  link!: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date(), nullable: true })
  updatedAt: Date | null = null

  @Property({ fieldName: 'archivedAt', nullable: true })
  archivedAt: Date | null = null
}
