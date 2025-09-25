import { forwardRef, Inject, Injectable, OnModuleInit } from '@nestjs/common'
import { User } from 'better-auth'
import { BetterAuthType, createBetterAuth } from '../../config/better-auth.config'
import { config } from '../../config/env.config'
import { EmailService } from '../email/email.service'
import { MembersService } from '../members/members.service'
import { CreateAuthUserDto } from './contracts/auth.contract'

@Injectable()
export class AuthService implements OnModuleInit {
  private _auth: BetterAuthType | null = null
  private static initPromise: Promise<void> | null = null

  constructor(
    private emailService: EmailService,
    @Inject(forwardRef(() => MembersService))
    private membersService: MembersService,
  ) { }

  async onModuleInit() {
    if (!AuthService.initPromise) {
      AuthService.initPromise = this.initialize()
    }
    await AuthService.initPromise
  }

  private async initialize() {
    if (this._auth)
      return

    this._auth = createBetterAuth({
      secret: config.betterAuth.secret,
      trustedOrigins: config.betterAuth.trustedOrigins,
      connectionStringUrl: config.database.connectionStringUrl,
      sendResetPassword: async (data) => {
        const url = `${config.clients.webApp.url}/reset-password?token=${data.token}`

        return this.emailService.sendEmail(
          {
            id: config.email.templates.resetPassword,
            name: 'RESET_PASSWORD',
          },
          { url },
          {
            email: data.user.email,
            name: data.user.name,
          },
        )
      },
      sendVerificationEmail: async (data) => {
        const url = `${config.clients.webApp.url}/verify-email?token=${data.token}`

        return this.emailService.sendEmail(
          {
            id: config.email.templates.registration,
            name: 'EMAIL_VERIFICATION',
          },
          {
            url,
            name: data.user.name,
          },
          {
            email: data.user.email,
            name: data.user.name,
          },
        )
      },
      getMember: async (userId: string) => {
        return this.membersService.getByAuthUserId(userId)
      },
    })
  }

  async createUser(data: CreateAuthUserDto & { name: string }): Promise<User> {
    const { user } = await this.auth.api.createUser({
      body: {
        ...data,
      },
    })

    await this.auth.api.sendVerificationEmail({
      body: {
        email: data.email,
      },
    })

    return user
  }

  get auth(): BetterAuthType {
    if (!this._auth) {
      throw new Error('Auth not initialized - call onModuleInit first')
    }
    return this._auth
  }

  get api() {
    return this.auth.api
  }
}
