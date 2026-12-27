import { EntityManager } from '@mikro-orm/core'
import { config } from '../config/env.config'
import { User } from '../modules/auth/auth.entity'
import { InitialSeeder } from './initial.seeder'

/**
 * Creates the default admin account at startup when it is missing. Never in
 * demo: its password is public, and the demo accounts come from the restore.
 */
export async function ensureDefaultAdmin(em: EntityManager): Promise<void> {
  if (config.env === 'demo') {
    return
  }

  const existingAdmin = await em.findOne(User, { email: 'admin@example.com' })
  if (!existingAdmin) {
    await new InitialSeeder().run(em)
  }
}
