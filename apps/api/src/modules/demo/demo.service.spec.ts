import { MikroORM } from '@mikro-orm/core'
import { ForbiddenException } from '@nestjs/common'
import { verifyPassword } from 'better-auth/crypto'
import { config } from '../../config/env.config'
import { Account, User } from '../auth/auth.entity'
import { DemoService } from './demo.service'

function createService() {
  const clearDatabase = jest.fn().mockResolvedValue(undefined)
  const create = jest.fn((_entity: unknown, data: object) => ({ ...data, medias: { add: jest.fn() }, guests: { add: jest.fn() } }))
  const em = {
    getConnection: () => ({ execute: jest.fn().mockResolvedValue([{ '?column?': 1 }]) }),
    fork: () => ({ create, flush: jest.fn().mockResolvedValue(undefined) }),
  }
  const orm = { em, getSchemaGenerator: () => ({ clearDatabase }) }
  const getCreated = <T>(entity: unknown) => create.mock.calls.filter(call => call[0] === entity).map(call => call[1] as T)

  return { service: new DemoService(orm as unknown as MikroORM), clearDatabase, create, getCreated }
}

describe('demo restore', () => {
  beforeEach(() => {
    jest.replaceProperty(config, 'env', 'demo')
  })

  afterEach(() => jest.restoreAllMocks())

  it('refuses without DEMO_SHARED_PASSWORD and deletes nothing', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: undefined })
    const { service, clearDatabase, create } = createService()

    await expect(service.restore()).rejects.toThrow(ForbiddenException)

    expect(clearDatabase).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })

  it('gives every account the configured password, not the old default', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: 'configured-password' })
    const { service, clearDatabase, getCreated } = createService()

    await service.restore()

    expect(clearDatabase).toHaveBeenCalledTimes(1)
    const users = getCreated<User>(User)
    const accounts = getCreated<Account>(Account)
    expect(users.length).toBeGreaterThan(0)
    expect(accounts).toHaveLength(users.length)
    expect(users.map(user => user.email)).not.toContain('admin@example.com')
    for (const { password } of accounts) {
      const hash = password ?? ''
      await expect(verifyPassword({ hash, password: 'configured-password' })).resolves.toBe(true)
      await expect(verifyPassword({ hash, password: 'Password123!' })).resolves.toBe(false)
    }
  })
})
