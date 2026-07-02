import { Entity, Enum, Index, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { Member } from '../members/members.entity'

export enum MediaType {
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
}

@Entity({ tableName: 'media' })
export class Media {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ type: 'uuid', fieldName: 'legacy_id', nullable: true })
  @Unique()
  @Index()
  legacyId: string | null = null

  @Enum(() => MediaType)
  type!: MediaType

  @Property()
  bucketName!: string

  @Property()
  fileName!: string

  @Property({ nullable: true })
  thumbnailFileName: string | null = null

  @Property({ nullable: true })
  mediumFileName: string | null = null

  @Property({ nullable: true })
  width: number | null = null

  @Property({ nullable: true })
  height: number | null = null

  @Property()
  createdAt!: Date

  @Property()
  updatedAt!: Date

  @ManyToOne(() => Member, { fieldName: 'uploaded_by', deleteRule: 'set null', nullable: true })
  uploadedBy: Member | null = null
}
