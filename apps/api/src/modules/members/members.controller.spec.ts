import { INestApplication } from '@nestjs/common'
import { createAccessTestApp, requestAs, TestSessionUser } from '../../test/test-access.utils'
import { Role } from '../auth/auth.entity'
import { MembersController } from './members.controller'
import { MembersService } from './members.service'

// The real services need a database connection
jest.mock('../auth/auth.service', () => ({ AuthService: class {} }))
jest.mock('./members.service', () => ({ MembersService: class {} }))
jest.mock('better-auth/node', () => ({ fromNodeHeaders: (headers: Record<string, string>) => new Headers(headers) }))

const MEMBER_ID = '6f0f3f1e-7f0b-4c53-9a39-0d3f0f1c1a01'
const MEMBER_URL = `/members/${MEMBER_ID}`

const owner: TestSessionUser = { id: 'user-owner', role: Role.USER, member: { id: MEMBER_ID } }
const creator: TestSessionUser = { id: 'user-creator', role: Role.USER, member: { id: 'member-creator' } }
const other: TestSessionUser = { id: 'user-other', role: Role.USER, member: { id: 'member-other' } }
const admin: TestSessionUser = { id: 'user-admin', role: Role.ADMIN, member: { id: 'member-admin' } }

const newMember = { firstName: 'Ada', lastName: 'Martin', gender: 'female' }

const memberDto = {
  id: MEMBER_ID,
  ...newMember,
  birthDate: null,
  deathDate: null,
  relations: [],
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('membersController access', () => {
  let app: INestApplication
  const membersService = {
    create: jest.fn().mockResolvedValue({ id: MEMBER_ID }),
    update: jest.fn().mockResolvedValue({ id: MEMBER_ID }),
    remove: jest.fn(),
    getById: jest.fn().mockResolvedValue(memberDto),
  }
  const find = jest.fn()

  beforeAll(async () => {
    app = await createAccessTestApp({
      controller: MembersController,
      providers: [{ provide: MembersService, useValue: membersService }],
      users: [owner, creator, other, admin],
      em: { find },
    })
  })

  beforeEach(() => jest.clearAllMocks())

  afterAll(() => app.close())

  describe('member with an account', () => {
    beforeEach(() => find.mockResolvedValue([{ authUser: { id: owner.id }, createdBy: { id: creator.id } }]))

    it.each([['the member', owner], ['an admin', admin]])('lets %s edit and delete it', async (_name, user) => {
      await requestAs(app, user, 'patch', MEMBER_URL).send({ nickname: 'Ada' }).expect(200)
      await requestAs(app, user, 'delete', MEMBER_URL).expect(200)
    })

    it.each([['its creator', creator], ['another user', other]])('refuses %s', async (_name, user) => {
      await requestAs(app, user, 'patch', MEMBER_URL).send({ nickname: 'Ada' }).expect(401)
      await requestAs(app, user, 'delete', MEMBER_URL).expect(401)
      expect(membersService.update).not.toHaveBeenCalled()
      expect(membersService.remove).not.toHaveBeenCalled()
    })
  })

  describe('member without an account', () => {
    beforeEach(() => find.mockResolvedValue([{ authUser: undefined, createdBy: { id: creator.id } }]))

    it('lets its creator edit, delete and give it an account', async () => {
      await requestAs(app, creator, 'patch', MEMBER_URL).send({ nickname: 'Ada' }).expect(200)
      await requestAs(app, creator, 'patch', MEMBER_URL).send({ authUser: { email: 'ada@example.com', language: 'fr' } }).expect(200)
      await requestAs(app, creator, 'delete', MEMBER_URL).expect(200)
    })

    it('refuses another user', async () => {
      await requestAs(app, other, 'patch', MEMBER_URL).send({ nickname: 'Ada' }).expect(401)
      await requestAs(app, other, 'delete', MEMBER_URL).expect(401)
    })
  })

  describe('account role', () => {
    const withRole = (role?: Role) => ({ ...newMember, authUser: { email: 'ada@example.com', role } })

    beforeEach(() => find.mockResolvedValue([{ authUser: undefined, createdBy: { id: creator.id } }]))

    it.each([['no role', undefined], ['the user role', Role.USER]])('lets a user create an account with %s', async (_name, role) => {
      await requestAs(app, creator, 'post', '/members').send(withRole(role)).expect(201)
      expect(membersService.create).toHaveBeenCalledTimes(1)
    })

    it('refuses an admin account created by a user', async () => {
      await requestAs(app, creator, 'post', '/members').send(withRole(Role.ADMIN)).expect(403)
      await requestAs(app, creator, 'patch', MEMBER_URL).send(withRole(Role.ADMIN)).expect(403)
      expect(membersService.create).not.toHaveBeenCalled()
      expect(membersService.update).not.toHaveBeenCalled()
    })

    it('lets an admin create an admin account', async () => {
      await requestAs(app, admin, 'post', '/members').send(withRole(Role.ADMIN)).expect(201)
      await requestAs(app, admin, 'patch', MEMBER_URL).send(withRole(Role.ADMIN)).expect(200)
    })
  })
})
