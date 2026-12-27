import { betterAuth, BetterAuthOptions, MiddlewareInputContext, MiddlewareOptions, User } from 'better-auth'
import { admin, customSession, openAPI } from 'better-auth/plugins'
import { Pool } from 'pg'
import { MemberDto } from '../modules/members/contracts/members.contract'

interface BetterAuthOptionsDynamic {
  secret: string
  trustedOrigins: string[]
  connectionStringUrl: string
  user?: BetterAuthOptions['user']
  sendResetPassword?: (
    data: { user: User, url: string, token: string },
    request: Request | undefined
  ) => Promise<void>
  sendVerificationEmail?: (
    data: { user: User, url: string, token: string },
    request: Request | undefined
  ) => Promise<void>
  beforeHook?: ((inputContext: MiddlewareInputContext<MiddlewareOptions>) => Promise<unknown>)
  afterHook?: ((inputContext: MiddlewareInputContext<MiddlewareOptions>) => Promise<unknown>)
  databaseHooks?: BetterAuthOptions['databaseHooks']
  getMember?: (userId: string) => Promise<MemberDto | null>
}

// We should use this, but sadly we do not have our custom fields in the session object (only the plugin added fields)
// https://github.com/better-auth/better-auth/issues/2818
// export type BetterAuthSession = ReturnType<typeof createAuth>['$Infer']['Session']

// My workaround to get the session type
export type BetterAuthSession = Awaited<ReturnType<ReturnType<typeof createBetterAuth>['api']['getSession']>>
export type LoggedInBetterAuthSession = NonNullable<BetterAuthSession>

export type BetterAuthType = ReturnType<typeof createBetterAuth>

/**
 * The context type for BetterAuth middleware.
 * This type is derived from the first parameter of the $context method of BetterAuthType.
 */
export type BetterAuthContext = ReturnType<typeof createBetterAuth>['$context']

export function createBetterAuth(options: BetterAuthOptionsDynamic) {
  const authOptions = {
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      // Invite-only: accounts are created from a member, never by the public endpoint
      disableSignUp: true,
      requireEmailVerification: true,
      autoSignIn: false,
      sendResetPassword: async (data, request) => {
        if (!options?.sendResetPassword)
          return
        return options?.sendResetPassword?.(data, request)
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: 60 * 60 * 24 * 10, // 10 days
      sendVerificationEmail: async (data, request) => {
        if (!options?.sendVerificationEmail)
          return
        return options?.sendVerificationEmail?.(data, request)
      },
    },
    database: new Pool({
      connectionString: options.connectionStringUrl,
    }),
    databaseHooks: options.databaseHooks,
    advanced: {
      database: {
        generateId: false, // Fix pour Better Auth 1.2.7 - nouvelle syntaxe
      },
    },
    rateLimit: {
      window: 50,
      max: 100,
    },
    hooks: {
      before: options?.beforeHook,
      after: options?.afterHook,
    },
    plugins: [
      admin({
        defaultRole: 'user',
        adminRoles: ['admin'],
      }),
      openAPI(),
    ],
  } satisfies BetterAuthOptions

  // We need to pass the options to the customSession plugin to infer the type correctly
  // If you don't do this, you will not have the properties added by plugins (ex. session.activeOrganizationId for the organization plugin)
  // See https://www.better-auth.com/docs/concepts/session-management#customizing-session-response
  return betterAuth({
    ...authOptions,
    user: {
      modelName: 'auth_user',
      additionalFields: {
        uiPreferences: {
          type: 'string',
          input: false,
        },
        passwordModified: {
          type: 'boolean',
          input: false,
          defaultValue: false,
        },
        emailPreferences: {
          type: 'string',
          input: false,
        },
        completedTours: {
          type: 'string',
          input: false,
        },
      },
    },
    session: {
      modelName: 'auth_session',
    },
    account: {
      modelName: 'auth_account',
    },
    verification: {
      modelName: 'auth_verification',
    },
    plugins: [
      ...(authOptions.plugins ?? []),
      customSession(async ({ user, session }) => {
        const member = await options?.getMember?.(user.id)
        const fullUser = member?.authUser

        return {
          session,
          user: {
            ...user,
            uiPreferences: fullUser?.uiPreferences,
            emailPreferences: fullUser?.emailPreferences,
            completedTours: fullUser?.completedTours,
            passwordModified: fullUser?.passwordModified ?? false,
            member,
          },
        }
      }, authOptions),
    ],
  })
}
