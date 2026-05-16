import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import { I18nService } from 'nestjs-i18n'
import Mailjet from 'node-mailjet'
import { config } from '../../config/env.config'
import { UiPreferences, User } from '../auth/auth.entity'
import { EmailOpts, EmailTemplates, EmailVariables } from './email.types'

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

const MAX_RETRIES = 5

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)
  private readonly mailjetClient!: Mailjet

  constructor(private readonly em: EntityManager, private readonly i18n: I18nService) {
    this.mailjetClient = new Mailjet({
      apiKey: config.email.apiKey,
      apiSecret: config.email.apiSecret,
    })
  }

  async sendEmails(opts: EmailOpts[], retryCount = 0): Promise<void> {
    const messages = []
    for (const opt of opts) {
      if (await this.checkOptOut(opt)) {
        this.logger.warn(`Skipping email "${opt.template}" (${opt.recipient.email}): user opted out`)
        continue
      }
      messages.push(this.prepareMessage(opt))
    }

    try {
      await this.mailjetClient
        .post('send', { version: 'v3.1' })
        .request({
          Messages: messages,
        })

      this.logger.log('Emails sent successfully')
    }
    // eslint-disable-next-line ts/no-explicit-any
    catch (error: any) {
      const statusCode
      = error?.statusCode
        || error?.response?.status
        || error?.response?.statusCode

      if (statusCode === 429) {
        if (retryCount >= MAX_RETRIES) {
          this.logger.error('Max retry attempts reached')
          throw error
        }

        // Retry-After header if available
        const retryAfter
        = Number(error?.response?.headers?.['retry-after']) || 0

        // Fallback exponential backoff
        const delay
        = retryAfter > 0
          ? retryAfter * 1000
          : Math.min(1000 * 2 ** retryCount, 30000)

        this.logger.warn(
          `Mailjet rate limited (429). Retrying in ${delay}ms...`,
        )

        await sleep(delay)

        return this.sendEmails(opts, retryCount + 1)
      }

      this.logger.error('Failed to send emails', error)

      throw error
    }
  }

  private async checkOptOut(opt: EmailOpts) {
    // Cannot opt out of critical emails
    if (['registration', 'reset-password'].includes(opt.template)) {
      return false
    }

    // Cannot check opt out for anonymous recipients
    if (!opt.recipient.id) {
      this.logger.warn(`Cannot check opt out for anonymous recipient: ${opt.recipient.email}`)
      return false
    }

    const user = await this.em.findOne(User, opt.recipient.id, { fields: ['emailPreferences'] })

    if (!user) {
      return false
    }

    let optIn = false
    switch (opt.template) {
      case 'new-post-with-title':
      case 'new-post-without-title':
      case 'new-album':
        optIn = user.emailPreferences.newContent
        break
      case 'event-reminder':
        optIn = user.emailPreferences.eventsReminders
        break
      case 'recap':
        optIn = user.emailPreferences.recaps
        break
      default:
        this.logger.warn(`Cannot check opt out for unknown template: ${opt.template}`)
        return false
    }

    return !optIn
  }

  private prepareMessage(opt: EmailOpts) {
    const { template, variables, recipient } = opt

    const templateId = this.getTemplateId(template)

    const templateVariables = this.getTemplateVariables(templateId, template, opt.recipient.language, variables)

    return {
      Subject: templateVariables.subject ?? 'Lonard',
      From: { Email: config.email.fromEmail, Name: config.email.fromName },
      To: [{ Email: recipient.email, Name: recipient.name }],
      TemplateID: templateId,
      TemplateLanguage: true,
      Variables: templateVariables,
    }
  }

  private getTemplateId(template: EmailTemplates) {
    switch (template) {
      case 'registration':
      case 'reset-password':
      case 'new-post-with-title':
      case 'new-post-without-title':
      case 'new-album':
      case 'event-reminder':
      case 'recap':
      default:
        return config.email.templates.base
    }
  }

  private getTemplateVariables(
    templateId: number,
    template: EmailTemplates,
    lang: UiPreferences['language'],
    customArgs: EmailVariables,
  ): Record<string, string | string[]> {
    let variables: Record<string, string | string[]>
    switch (templateId) {
      case config.email.templates.base:
      default:
        // eslint-disable-next-line no-case-declarations
        const { url, ...rest } = customArgs
        variables = {
          subject: this.i18n.t(`${template}.subject`, { lang }),
          tagline: this.i18n.t(`${template}.tagline`, { lang }),
          paragraphs: this.i18n.t(`${template}.paragraphs`, { lang, args: { ...rest } }),
          button: this.i18n.t(`${template}.button`, { lang }),
          url,
        }
        break
    }
    return variables
  }
}
