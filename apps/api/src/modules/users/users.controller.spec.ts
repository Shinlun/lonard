import { ZodValidationExceptionFilter } from '@lonestone/nzoth/server'
import { CanActivate, ExecutionContext, INestApplication, Injectable, UnauthorizedException } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import supertest from 'supertest'
import { UsersController } from './users.controller'
import { UsersService } from './users.service'

// Minimal guard: the real AuthGuard needs the full env config (and a database).
@Injectable()
class FakeGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest()
    const userId = req.headers['x-test-user-id']
    if (!userId) {
      throw new UnauthorizedException()
    }
    req.session = { user: { id: userId } }
    return true
  }
}

// No database: the service is mocked, the DB-level merge is covered in users.service.spec.ts.
describe('usersController tours', () => {
  let app: INestApplication
  const usersService = {
    completeTour: jest.fn().mockResolvedValue({ home: '2026-01-01T00:00:00.000Z' }),
    resetTours: jest.fn().mockResolvedValue({}),
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }, { provide: APP_GUARD, useClass: FakeGuard }],
    }).compile()
    app = moduleRef.createNestApplication()
    app.useGlobalFilters(new ZodValidationExceptionFilter())
    await app.init()
  })

  beforeEach(() => jest.clearAllMocks())

  afterAll(async () => {
    await app.close()
  })

  const authed = (method: 'post' | 'delete', url: string) =>
    supertest(app.getHttpServer())[method](url)
      .set('x-test-user-id', 'user-1')

  it('completes a tour for the session user, twice (idempotent)', async () => {
    await authed('post', '/users/me/tours/home/complete').expect(201)
    await authed('post', '/users/me/tours/home/complete').expect(201)
    expect(usersService.completeTour).toHaveBeenCalledTimes(2)
    expect(usersService.completeTour).toHaveBeenCalledWith('user-1', 'home')
  })

  it('rejects an unknown tour id', async () => {
    const res = await authed('post', '/users/me/tours/nope/complete')
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(res.status).toBeLessThan(500)
    expect(usersService.completeTour).not.toHaveBeenCalled()
  })

  it('resets the tours of the session user', async () => {
    await authed('delete', '/users/me/tours').expect(200)
    expect(usersService.resetTours).toHaveBeenCalledWith('user-1')
  })

  it('refuses unauthenticated access', async () => {
    await supertest(app.getHttpServer()).post('/users/me/tours/home/complete').expect(401)
    await supertest(app.getHttpServer()).delete('/users/me/tours').expect(401)
    expect(usersService.completeTour).not.toHaveBeenCalled()
  })
})
