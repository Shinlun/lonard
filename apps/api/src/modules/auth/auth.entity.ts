import {
  Collection,
  Entity,
  Enum,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/core'
import { Member } from '../members/members.entity'

export enum Role {
  USER = 'user',
  ADMIN = 'admin',
}

export interface UiPreferences {
  theme: 'dark' | 'light'
  language: 'fr' | 'en' | 'it' | 'kr' | 'pl' | 'system'
  primaryColor: 'emerald' | 'blue' | 'violet' | 'amber' | 'rose'
}

export interface EmailPreferences {
  newContent: boolean
  eventsReminders: boolean
  recaps: boolean
}

/** Tour ID -> ISO date of completion. */
export type CompletedTours = Record<string, string>

@Entity({ tableName: 'auth_user' })
export class User {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  name!: string

  @Property()
  @Unique()
  email!: string

  @Property({ fieldName: 'emailVerified' })
  emailVerified: boolean = false

  @Property({ type: 'boolean', default: false })
  passwordModified: boolean = false

  @Enum({ items: () => Role, default: Role.USER })
  role!: Role

  @Property({ type: 'boolean', default: false })
  banned!: boolean

  @Property({ fieldName: 'banReason', nullable: true })
  banReason: string | null = null

  @Property({ fieldName: 'banExpires', nullable: true })
  banExpires: Date | null = null

  @Property({
    type: 'jsonb',
    default: JSON.stringify({
      theme: 'dark',
      language: 'fr',
      primaryColor: 'emerald',
    }),
  })
  uiPreferences: UiPreferences = {
    theme: 'dark',
    language: 'system',
    primaryColor: 'emerald',
  }

  @Property({
    type: 'jsonb',
    default: JSON.stringify({
      newContent: true,
      eventsReminders: true,
      recaps: true,
    }),
  })
  emailPreferences: EmailPreferences = {
    newContent: true,
    eventsReminders: true,
    recaps: true,
  }

  @Property({ type: 'jsonb', default: '{}' })
  completedTours: CompletedTours = {}

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @OneToOne(() => Member, { nullable: true, deleteRule: 'cascade' })
  member?: Member

  @OneToMany(() => Member, member => member.createdBy)
  createdMembers = new Collection<Member>(this)
}

@Entity({ tableName: 'auth_session' })
export class Session {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ fieldName: 'expiresAt' })
  expiresAt!: Date

  @Property()
  @Unique()
  token!: string

  @Property()
  impersonatedBy!: string | null

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ fieldName: 'ipAddress', nullable: true })
  ipAddress?: string

  @Property({ fieldName: 'userAgent', nullable: true })
  userAgent?: string

  @ManyToOne(() => User, { fieldName: 'userId' })
  user!: User
}

@Entity({ tableName: 'auth_account' })
export class Account {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ fieldName: 'accountId' })
  accountId!: string

  @Property({ fieldName: 'providerId' })
  providerId!: string

  @ManyToOne(() => User, { fieldName: 'userId' })
  user!: User

  @Property({ fieldName: 'accessToken', nullable: true })
  accessToken?: string

  @Property({ fieldName: 'refreshToken', nullable: true })
  refreshToken?: string

  @Property({ fieldName: 'idToken', nullable: true })
  idToken?: string

  @Property({ fieldName: 'accessTokenExpiresAt', nullable: true })
  accessTokenExpiresAt?: Date

  @Property({ fieldName: 'refreshTokenExpiresAt', nullable: true })
  refreshTokenExpiresAt?: Date

  @Property({ nullable: true })
  scope?: string

  @Property({ nullable: true })
  password?: string

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}

@Entity({ tableName: 'auth_verification' })
export class Verification {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property()
  identifier!: string

  @Property()
  value!: string

  @Property({ fieldName: 'expiresAt' })
  expiresAt!: Date

  @Property({ fieldName: 'createdAt' })
  createdAt: Date = new Date()

  @Property({ fieldName: 'updatedAt', onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}
