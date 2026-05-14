import type {
  AuthContext,
  MiddlewareContext,
  MiddlewareOptions,
} from 'better-auth'
import { Injectable } from '@nestjs/common'
import { BeforeHook, Hook } from './auth.decorator'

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
  /**
   * Force `revokeOtherSessions: true` on every change-password request so
   * the policy cannot be bypassed by a client that omits or lies about the
   * flag. See https://www.better-auth.com/docs/concepts/hooks for the
   * "return new context" pattern.
   */
  @BeforeHook('/change-password')
  async forceRevokeOtherSessionsOnPasswordChange(ctx: BetterAuthHookContext) {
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
}
