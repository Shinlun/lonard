import { Collection, Entity, Enum, Index, ManyToOne, OneToMany, OneToOne, PrimaryKey, Property, Unique } from '@mikro-orm/core'
import { User } from '../auth/auth.entity'
import { Media } from '../media/media.entity'
import { Notification } from '../notifications/notifications.entity'
import { Relation } from '../relations/relations.entity'

export enum MemberGender {
  MALE = 'male',
  FEMALE = 'female',
  OTHER = 'other',
  UNKNOWN = 'unknown',
}

@Entity({ tableName: 'member' })
export class Member {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ type: 'uuid', fieldName: 'legacy_id', nullable: true })
  @Unique()
  @Index()
  legacyId: string | null = null

  @Property()
  @Index()
  firstName!: string

  @Property()
  @Index()
  lastName!: string

  @Property({ nullable: true })
  @Index()
  birthName: string | null = null

  @Property({ nullable: true })
  @Index()
  nickname: string | null = null

  @Property({ nullable: true })
  birthDate: Date | null = null

  @Property({ nullable: true })
  deathDate: Date | null = null

  @Enum({ items: () => MemberGender, default: MemberGender.UNKNOWN })
  gender: MemberGender = MemberGender.UNKNOWN

  @Property({ nullable: true })
  email: string | null = null

  @Property({ type: 'text', nullable: true })
  address: string | null = null

  @Property({ nullable: true })
  city: string | null = null

  @Property({ nullable: true })
  zip: string | null = null

  @Property({ nullable: true })
  country: string | null = null

  @Property({ nullable: true })
  phoneNumber: string | null = null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @OneToMany(() => Relation, relation => relation.member1)
  incomingRelations = new Collection<Relation>(this)

  @OneToMany(() => Relation, relation => relation.member2)
  outgoingRelations = new Collection<Relation>(this)

  @OneToOne(() => User, user => user.member, { nullable: true, deleteRule: 'set null' })
  authUser?: User

  @OneToOne(() => Media, { nullable: true, deleteRule: 'set null' })
  avatar?: Media

  @OneToMany(() => Media, media => media.uploadedBy)
  media = new Collection<Media>(this)

  @ManyToOne(() => User, { nullable: true, fieldName: 'created_by', deleteRule: 'set null' })
  createdBy?: User

  @OneToMany(() => Notification, notification => notification.member)
  notifications = new Collection<Notification>(this)

  get relations() {
    return new Collection<Relation>(this, [...this.incomingRelations.getItems(), ...this.outgoingRelations.getItems()])
  }

  // Computed fields for indexed search
  @Property({ generated: `
    (COALESCE(first_name, '') || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END) STORED
    `, type: 'text', nullable: true })
  @Index()
  fullName1: string | null = null

  @Property({ generated: `
    (COALESCE(first_name, '') || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END) STORED
    `, type: 'text', nullable: true })
  @Index()
  fullName2: string | null = null

  @Property({ generated: `
    (COALESCE(nickname, '') || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END) STORED
    `, type: 'text', nullable: true })
  @Property({ generated: '(nickname || \' \' || birth_name || \' \' || last_name) STORED', type: 'text', nullable: true })
  @Index()
  nicknameFull1: string | null = null

  @Property({ generated: `
    (COALESCE(nickname, '') || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END) STORED
    `, type: 'text', nullable: true })
  @Index()
  nicknameFull2: string | null = null
}
