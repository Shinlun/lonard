import type {
  AuthContext,
  MiddlewareContext,
  MiddlewareOptions,
} from 'better-auth'
import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable } from '@nestjs/common'
import { AfterHook, BeforeHook, Hook } from './auth.decorator'
import { User } from './auth.entity'

type BetterAuthHookContext = MiddlewareContext<
  MiddlewareOptions,
  AuthContext & {
    returned?: unknown
    responseHeaders?: Headers
  }
>

@Injectable()
@Hook()
export class AuthHooks {
  constructor(private readonly em: EntityManager) {}

  /**
   * Force `revokeOtherSessions: true` on every change-password request so
   * the policy cannot be bypassed by a client that omits or lies about the
   * flag. See https://www.better-auth.com/docs/concepts/hooks for the
   * "return new context" pattern.
   */
  @BeforeHook('/change-password')
  async forceRevokeOtherSessionsOnPasswordChange(ctx: BetterAuthHookContext): Promise<{ context: unknown }> {
    return {
      context: {
        ...ctx,
        body: {
          ...(ctx.body as Record<string, unknown> | undefined),
          revokeOtherSessions: true,
        },
      },
    }
  }

  /**
   * After a successful password change, mark the user as having modified
   * their password so the "please change your password" banner stops
   * showing on the SPA.
   */
  @AfterHook('/change-password')
  async markPasswordModified(ctx: BetterAuthHookContext): Promise<void> {
    const session = ctx.context.session as { user?: { id?: string } } | undefined
    const newSession = ctx.context.newSession as { user?: { id?: string } } | undefined
    const userId = session?.user?.id ?? newSession?.user?.id
    if (!userId)
      return

    await this.em.nativeUpdate(User, { id: userId }, { passwordModified: true })
  }
}
