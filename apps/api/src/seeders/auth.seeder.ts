import { faker } from '@faker-js/faker'
import { Dictionary, EntityManager } from '@mikro-orm/core'
import { Seeder } from '@mikro-orm/seeder'
import { hashPassword } from 'better-auth/crypto'
import { Member } from 'src/modules/members/members.entity'
import { Account, Role, User } from '../modules/auth/auth.entity'

const password = 'Password123!'

const admin = {
  name: 'Admin Lonard',
  firstName: 'Admin',
  lastName: 'Lonard',
  email: 'admin@example.com',
  password,
  role: Role.ADMIN,
}

const defaultUser = {
  name: 'John Doe',
  firstName: 'John',
  lastName: 'Doe',
  email: 'user@lonestone.com',
  password,
  role: Role.USER,
}

const users = Array.from({ length: faker.number.int({ min: 5, max: 10 }) }, () => ({
  name: faker.person.fullName(),
  firstName: faker.person.firstName(),
  lastName: faker.person.lastName(),
  email: faker.internet.email(),
  password: 'Password123!',
  role: Role.USER,
}))

export class AuthSeeder extends Seeder {
  async run(em: EntityManager, context: Dictionary): Promise<void> {
    context.users = []
    for (const userData of [admin, defaultUser, ...users]) {
      // Create user
      const user = new User()
      user.name = userData.name
      user.email = userData.email.toLowerCase()
      user.emailVerified = true
      user.role = userData.role

      const member = new Member()
      member.firstName = userData.firstName
      member.lastName = userData.lastName

      user.member = member

      await em.persistAndFlush(user)
      context.users.push(user)

      // Create account with password
      const account = new Account()
      account.user = user
      account.providerId = 'credential'
      account.accountId = crypto.randomUUID()
      // Store the password directly
      account.password = await hashPassword(userData.password)

      await em.persistAndFlush(account)
    }
  }
}
