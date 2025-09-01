import { EntityManager } from '@mikro-orm/core'
import { Seeder } from '@mikro-orm/seeder'
import { hashPassword } from 'better-auth/crypto'
import { Account, Role, User } from '../modules/auth/auth.entity'

/**
 * InitialSeeder creates a single admin user
 */
export class InitialSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // Create user
    const user = new User()
    user.name = 'James Doe'
    user.firstName = 'James'
    user.lastName = 'Doe'
    user.email = 'admin@example.com'
    user.role = Role.ADMIN
    user.banned = false
    user.banReason = null
    user.banExpires = null
    user.emailVerified = true
    await em.persistAndFlush(user)

    // Create account with password
    const account = new Account()
    account.user = user
    account.providerId = 'credential'
    account.accountId = crypto.randomUUID()
    account.password = await hashPassword('Password123!')
    await em.persistAndFlush(account)
  }
}
