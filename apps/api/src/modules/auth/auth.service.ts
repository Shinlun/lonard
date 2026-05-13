import { forwardRef, Inject, Injectable, OnModuleInit } from '@nestjs/common'
import { User } from 'better-auth'
import { I18nService } from 'nestjs-i18n'
import { BetterAuthType, createBetterAuth } from '../../config/better-auth.config'
import { config } from '../../config/env.config'
import { EmailService } from '../email/email.service'
import { MembersService } from '../members/members.service'
import { UsersService } from '../users/users.service'
import { CreateAuthUserDto } from './contracts/auth.contract'

@Injectable()
export class AuthService implements OnModuleInit {
  private _auth: BetterAuthType | null = null
  private static initPromise: Promise<void> | null = null

  constructor(
    private emailService: EmailService,
    @Inject(forwardRef(() => MembersService))
    private membersService: MembersService,
    private usersService: UsersService,
    private i18n: I18nService,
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

        const userPreferences = await this.usersService.getUiPreferences(data.user.id)

        const lang = userPreferences?.language ?? 'fr'

        return this.emailService.sendEmail(
          {
            id: config.email.templates.resetPassword,
            name: 'RESET_PASSWORD',
          },
          {
            subject: this.i18n.t('reset-password.subject', { lang }),
            tagLine: this.i18n.t('reset-password.tagline', { lang }),
            p1: this.i18n.t('reset-password.p1', { lang, args: { name: data.user.name } }),
            button: this.i18n.t('reset-password.button', { lang }),
            url,
          },
          {
            email: data.user.email,
            name: data.user.name,
          },
        )
      },
      sendVerificationEmail: async (data) => {
        const url = `${config.clients.webApp.url}/verify-email?token=${data.token}`

        const userPreferences = await this.usersService.getUiPreferences(data.user.id)

        const lang = userPreferences?.language ?? 'fr'

        return this.emailService.sendEmail(
          {
            id: config.email.templates.registration,
            name: 'EMAIL_VERIFICATION',
          },
          {
            subject: this.i18n.t('email-verification.subject', { lang }),
            url,
            tagLine: this.i18n.t('email-verification.tagline', { lang }),
            p1: this.i18n.t('email-verification.p1', { lang, args: { name: data.user.name } }),
            p2: this.i18n.t('email-verification.p2', { lang }),
            button: this.i18n.t('email-verification.button', { lang }),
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
