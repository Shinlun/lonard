import { EntityManager } from '@mikro-orm/core'
import { hashPassword } from 'better-auth/crypto'
import { Account, Role, User } from '../modules/auth/auth.entity'

/**
 * Creates a test user
 * @param em The EntityManager instance
 * @param overrides Options to customize the user
 * @returns The created user
 */
export async function createUserData(em: EntityManager, overrides?: Partial<User>, password?: string): Promise<User> {
  const user = em.create(User, {
    name: overrides?.name ?? 'Test User',
    email: overrides?.email ?? `test-${Math.random().toString(36).substring(2, 8)}@lonestone.com`,
    emailVerified: overrides?.emailVerified ?? true,
    role: overrides?.role ?? Role.USER,
    uiPreferences: overrides?.uiPreferences ?? {
      theme: 'dark',
      language: 'fr',
      primaryColor: 'emerald',
    },
    banned: overrides?.banned ?? false,
    banReason: overrides?.banReason ?? null,
    banExpires: overrides?.banExpires ?? null,
    passwordModified: overrides?.passwordModified ?? true,
    emailPreferences: overrides?.emailPreferences ?? {
      newContent: true,
      eventsReminders: true,
      recaps: true,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  })
  await em.persistAndFlush(user)

  const account = new Account()
  account.user = user
  account.providerId = 'credential'
  account.accountId = crypto.randomUUID()
  // Store the password directly
  account.password = await hashPassword(password ?? 'Password123!')
  await em.persistAndFlush(account)

  return user
}
