import { EntityManager } from '@mikro-orm/core'
import { config } from '../config/env.config'
import { User } from '../modules/auth/auth.entity'
import { ensureDefaultAdmin } from './ensure-default-admin'

function createEntityManager(existingAdmin: User | null) {
  return {
    findOne: jest.fn().mockResolvedValue(existingAdmin),
    persistAndFlush: jest.fn().mockResolvedValue(undefined),
  }
}

describe('ensureDefaultAdmin', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each(['development', 'test', 'develop', 'production'] as const)('creates the missing admin in %s', async (env) => {
    jest.replaceProperty(config, 'env', env)
    const em = createEntityManager(null)

    await ensureDefaultAdmin(em as unknown as EntityManager)

    expect(em.persistAndFlush).toHaveBeenCalledWith(expect.objectContaining({ email: 'admin@example.com', role: 'admin' }))
  })

  it('creates nothing when the admin exists', async () => {
    jest.replaceProperty(config, 'env', 'production')
    const em = createEntityManager(new User())

    await ensureDefaultAdmin(em as unknown as EntityManager)

    expect(em.persistAndFlush).not.toHaveBeenCalled()
  })

  it('never creates the admin in demo', async () => {
    jest.replaceProperty(config, 'env', 'demo')
    const em = createEntityManager(null)

    await ensureDefaultAdmin(em as unknown as EntityManager)

    expect(em.persistAndFlush).not.toHaveBeenCalled()
  })
})
