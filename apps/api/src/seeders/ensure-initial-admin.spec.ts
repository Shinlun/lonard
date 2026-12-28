import { EntityManager } from '@mikro-orm/core'
import { Logger } from '@nestjs/common'
import { verifyPassword } from 'better-auth/crypto'
import { config, configValidationSchema } from '../config/env.config'
import { Account, Role, User } from '../modules/auth/auth.entity'
import { ensureInitialAdmin } from './ensure-initial-admin'

const credentials = { email: 'owner@example.com', password: 'a-long-password' }

/** The accounts of the database, and everything that is created. */
function createEntityManager(users: Partial<User>[] = []) {
  const created: object[] = []
  const persistAndFlush = jest.fn(async (entity: object) => {
    created.push(entity)
  })
  const em = {
    findOne: jest.fn(async (_: unknown, where: Partial<User>) =>
      users.find(user => Object.entries(where).every(([key, value]) => user[key as keyof User] === value)) ?? null),
    persistAndFlush,
    transactional: jest.fn(async (callback: (em: unknown) => Promise<void>) => callback({ persistAndFlush })),
  }
  return { em: em as unknown as EntityManager, created }
}

describe('ensureInitialAdmin', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation()
    jest.spyOn(Logger.prototype, 'warn').mockImplementation()
    jest.spyOn(Logger.prototype, 'error').mockImplementation()
  })

  afterEach(() => jest.restoreAllMocks())

  it('creates the admin with the configured credentials', async () => {
    jest.replaceProperty(config, 'initialAdmin', credentials)
    const { em, created } = createEntityManager([{ email: 'someone@example.com', role: Role.USER }])

    await ensureInitialAdmin(em)

    expect(created.find(entity => entity instanceof User)).toMatchObject({ email: credentials.email, role: Role.ADMIN, emailVerified: true })
    const account = created.find(entity => entity instanceof Account)
    await expect(verifyPassword({ hash: account!.password!, password: credentials.password })).resolves.toBe(true)
  })

  it('creates nothing when there is an admin, even with another email', async () => {
    jest.replaceProperty(config, 'initialAdmin', credentials)
    const { em, created } = createEntityManager([{ email: 'other@example.com', role: Role.ADMIN }])

    await ensureInitialAdmin(em)

    expect(created).toEqual([])
  })

  it('creates nothing without credentials', async () => {
    jest.replaceProperty(config, 'initialAdmin', { email: undefined, password: undefined })
    const { em, created } = createEntityManager()

    await ensureInitialAdmin(em)

    expect(created).toEqual([])
    expect(Logger.prototype.warn).toHaveBeenCalled()
  })

  it('does not change an account that already has this email', async () => {
    jest.replaceProperty(config, 'initialAdmin', credentials)
    const { em, created } = createEntityManager([{ email: credentials.email, role: Role.USER }])

    await ensureInitialAdmin(em)

    expect(created).toEqual([])
    expect(Logger.prototype.error).toHaveBeenCalled()
  })
})

describe('the credentials of the initial admin', () => {
  const { INITIAL_ADMIN_EMAIL: email, INITIAL_ADMIN_PASSWORD: password } = configValidationSchema.shape

  it('are optional, and empty means not set', () => {
    expect(email.parse(undefined)).toBeUndefined()
    expect(email.parse('')).toBeUndefined()
    expect(password.parse('')).toBeUndefined()
  })

  it('are checked when they are set', () => {
    // Better Auth looks for emails in lower case
    expect(email.parse('Owner@Example.com')).toBe('owner@example.com')
    expect(email.safeParse('owner').success).toBe(false)
    expect(password.safeParse('too-short').success).toBe(false)
  })
})
