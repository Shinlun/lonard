import { MikroORM } from '@mikro-orm/core'
import { ForbiddenException } from '@nestjs/common'
import { verifyPassword } from 'better-auth/crypto'
import { config } from '../../config/env.config'
import { getDemoPhotos } from '../../seeders/demo-fixtures'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../test/test-access.utils'
import { Account, Role, User } from '../auth/auth.entity'
import { MediaService } from '../media/media.service'
import { Post } from '../posts/entities/posts.entity'
import { DemoController } from './demo.controller'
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

  const uploadImageIfMissing = jest.fn().mockResolvedValue(undefined)
  const service = new DemoService(orm as unknown as MikroORM, { uploadImageIfMissing } as unknown as MediaService)

  return { service, uploadImageIfMissing, clearDatabase, create, getCreated }
}

describe('demo restore', () => {
  beforeEach(() => {
    jest.replaceProperty(config, 'env', 'demo')
  })

  afterEach(() => jest.restoreAllMocks())

  it('refuses without DEMO_SHARED_PASSWORD and deletes nothing', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: undefined })
    const { service, clearDatabase, create } = createService()

    await expect(service.restore('fr')).rejects.toThrow(ForbiddenException)

    expect(clearDatabase).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })

  it('gives every account the configured password, not the old default', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: 'configured-password' })
    const { service, clearDatabase, getCreated } = createService()

    await service.restore('fr')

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

  it('uploads the post photos before deleting anything', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: 'configured-password' })
    const { service, clearDatabase, uploadImageIfMissing } = createService()

    await service.restore('fr')

    expect(uploadImageIfMissing.mock.calls.map(call => call[1]).sort()).toEqual(getDemoPhotos().map(({ media }) => media.fileName).sort())
    expect(Math.max(...uploadImageIfMissing.mock.invocationCallOrder)).toBeLessThan(clearDatabase.mock.invocationCallOrder[0])
  })

  it('deletes nothing when a photo cannot be uploaded', async () => {
    jest.replaceProperty(config, 'demo', { sharedPassword: 'configured-password' })
    const { service, clearDatabase, uploadImageIfMissing } = createService()
    uploadImageIfMissing.mockRejectedValueOnce(new Error('storage down'))

    await expect(service.restore('fr')).rejects.toThrow('storage down')

    expect(clearDatabase).not.toHaveBeenCalled()
  })

  describe('pOST /admin/demo/restore', () => {
    const admin: TestSessionUser = { id: 'admin', role: Role.ADMIN }

    async function restoreWith(query: string) {
      jest.replaceProperty(config, 'demo', { sharedPassword: 'configured-password' })
      const { service, clearDatabase, getCreated } = createService()
      const app = await createAccessTestApp({
        controller: DemoController,
        providers: [{ provide: DemoService, useValue: service }],
        users: [admin],
        em: {},
      })
      const response = await requestAs(app, admin, 'post', `/admin/demo/restore${query}`)
      await app.close()
      return { status: response.status, clearDatabase, getCreated }
    }

    it.each([
      ['', 'fr', 'Bienvenue !'],
      ['?language=fr', 'fr', 'Bienvenue !'],
      ['?language=en', 'en', 'Welcome!'],
      ['?language=kr', 'kr', '환영합니다!'],
    ])('with "%s", restores the content and the interface in %s', async (query, language, title) => {
      const { status, getCreated } = await restoreWith(query)

      expect(status).toBe(201)
      expect(getCreated<Post>(Post).map(post => post.title)).toContain(title)
      expect(new Set(getCreated<User>(User).map(user => user.uiPreferences.language))).toEqual(new Set([language]))
    })

    it.each(['it', 'de', ''])('refuses the language "%s" and deletes nothing', async (language) => {
      const { status, clearDatabase } = await restoreWith(`?language=${language}`)

      expect(status).toBe(400)
      expect(clearDatabase).not.toHaveBeenCalled()
    })
  })
})
