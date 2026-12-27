import { ZodValidationExceptionFilter } from '@lonestone/nzoth/server'
import { EntityManager } from '@mikro-orm/postgresql'
import { INestApplication, Provider, Type } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import supertest from 'supertest'
import { Role } from '../modules/auth/auth.entity'
import { AuthGuard } from '../modules/auth/auth.guard'
import { AuthService } from '../modules/auth/auth.service'

export interface TestSessionUser {
  id: string
  role: Role
  member?: { id: string }
}

/**
 * Starts a controller behind the real AuthGuard. The session and the database are mocked:
 * `users` are the accounts that can be impersonated with `requestAs`, `findOne` and `find`
 * stand for the entities loaded by the guard.
 */
export async function createAccessTestApp(options: {
  controller: Type
  providers: Provider[]
  users: TestSessionUser[]
  em: { findOne?: jest.Mock, find?: jest.Mock }
}) {
  const getSession = async ({ headers }: { headers: Headers }) => {
    const user = options.users.find(({ id }) => id === headers.get('x-test-user-id'))
    return user ? { user } : null
  }

  const moduleRef = await Test.createTestingModule({
    controllers: [options.controller],
    providers: [
      ...options.providers,
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: AuthService, useValue: { api: { getSession } } },
      { provide: EntityManager, useValue: options.em },
    ],
  }).compile()

  const app = moduleRef.createNestApplication()
  app.useGlobalFilters(new ZodValidationExceptionFilter())
  await app.init()

  return app
}

export function requestAs(app: INestApplication, user: TestSessionUser | null, method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string) {
  const request = supertest(app.getHttpServer())[method](url)
  return user ? request.set('x-test-user-id', user.id) : request
}
