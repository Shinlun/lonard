import { INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../test/test-access.utils'
import { Role } from '../auth/auth.entity'
import { RelationsController } from './relations.controller'
import { RelationsService } from './relations.service'

// The real AuthService needs a database connection
jest.mock('../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const RELATION_URL = '/relations/6f0f3f1e-7f0b-4c53-9a39-0d3f0f1c1a01'

const relative: TestSessionUser = { id: 'user-relative', role: Role.USER, member: { id: 'member-relative' } }
const creator: TestSessionUser = { id: 'user-creator', role: Role.USER, member: { id: 'member-creator' } }
const admin: TestSessionUser = { id: 'user-admin', role: Role.ADMIN, member: { id: 'member-admin' } }

describe('relationsController access', () => {
  let app: INestApplication
  const relationsService = { remove: jest.fn() }
  const findOne = jest.fn()

  const memberWithAccount = { authUser: { id: relative.id }, createdBy: { id: creator.id } }
  const accountlessMember = { authUser: undefined, createdBy: { id: creator.id } }
  const unmanagedMember = { authUser: undefined, createdBy: undefined }

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: RelationsController,
      providers: [{ provide: RelationsService, useValue: relationsService }],
      users: [relative, creator, admin],
      em: { findOne },
    })
  })

  beforeEach(() => jest.clearAllMocks())

  afterAll(() => app.close())

  it('lets a related member and an admin delete the relation', async () => {
    findOne.mockResolvedValue({ member1: memberWithAccount, member2: unmanagedMember })
    await requestAs(app, relative, 'delete', RELATION_URL).expect(200)
    await requestAs(app, admin, 'delete', RELATION_URL).expect(200)
  })

  it('lets the manager of an accountless member delete the relation', async () => {
    findOne.mockResolvedValue({ member1: unmanagedMember, member2: accountlessMember })
    await requestAs(app, creator, 'delete', RELATION_URL).expect(200)
  })

  it('refuses the creator of a member who now has an account', async () => {
    findOne.mockResolvedValue({ member1: memberWithAccount, member2: unmanagedMember })
    await requestAs(app, creator, 'delete', RELATION_URL).expect(401)
    expect(relationsService.remove).not.toHaveBeenCalled()
  })
})
