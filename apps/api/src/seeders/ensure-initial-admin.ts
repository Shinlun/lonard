import { EntityManager } from '@mikro-orm/core'
import { Logger } from '@nestjs/common'
import { hashPassword } from 'better-auth/crypto'
import { config } from '../config/env.config'
import { Account, Role, User } from '../modules/auth/auth.entity'
import { Member } from '../modules/members/members.entity'

const logger = new Logger('InitialAdmin')

/**
 * Creates the first admin account at startup, with the credentials chosen at
 * installation. Does nothing once an admin exists, whatever its email. There are
 * no default credentials: they would be public, like this file.
 */
export async function ensureInitialAdmin(em: EntityManager): Promise<void> {
  const existingAdmin = await em.findOne(User, { role: Role.ADMIN })
  if (existingAdmin) {
    return
  }

  const { email, password } = config.initialAdmin
  if (!email || !password) {
    logger.warn('There is no admin account. Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD, then restart the API to create it.')
    return
  }

  if (await em.findOne(User, { email })) {
    logger.error('The first admin account was not created: INITIAL_ADMIN_EMAIL already belongs to an account that is not an admin.')
    return
  }

  const hashedPassword = await hashPassword(password)

  // All or nothing: an admin without a password could not sign in, and would never be replaced
  await em.transactional(async (transaction) => {
    const member = new Member()
    member.firstName = 'Admin'
    member.lastName = 'Lonard'
    await transaction.persistAndFlush(member)

    const user = new User()
    user.name = 'Admin Lonard'
    user.email = email
    user.role = Role.ADMIN
    user.banned = false
    user.banReason = null
    user.banExpires = null
    user.emailVerified = true
    user.member = member
    await transaction.persistAndFlush(user)

    const account = new Account()
    account.user = user
    account.providerId = 'credential'
    account.accountId = crypto.randomUUID()
    account.password = hashedPassword
    await transaction.persistAndFlush(account)
  })
  logger.log('The first admin account was created')
}
