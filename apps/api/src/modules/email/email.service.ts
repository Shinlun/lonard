import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import Mailjet from 'node-mailjet'
import { config } from '../../config/env.config'
import { EmailPreferences, User } from '../auth/auth.entity'

interface MailjetTemplate {
  id: number
  name: string
  data?: {
    [key: string]: string
  }
}
interface Recipient {
  email: string
  name?: string
}

interface EmailOptions {
  recipient: Recipient
}

export type RegistrationEmailInput = EmailOptions & {
  url: string
}

export type ResetPasswordEmailInput = EmailOptions & {
  url: string
}
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)
  private readonly mailjetClient!: Mailjet

  constructor(private readonly em: EntityManager) {
    this.mailjetClient = new Mailjet({
      apiKey: config.email.apiKey,
      apiSecret: config.email.apiSecret,
    })
  }

  /**
   * Sends a non-critical transactional email to the given user, but only if
   * they have not opted out via their `emailPreferences` flag. Critical
   * auth emails (verification, password reset) should keep using
   * {@link EmailService.sendEmail} directly so they always go out.
   */
  async sendTransactionalEmail(
    userId: string,
    template: MailjetTemplate,
    variables: { [key: string]: string | string[] },
    recipient: Recipient,
    topic: keyof EmailPreferences,
  ): Promise<void> {
    const user = await this.em.findOne(User, userId, { fields: ['emailPreferences'] })

    if (user && user.emailPreferences[topic as keyof EmailPreferences] === false) {
      this.logger.debug(
        `Skipping transactional email "${template.name}" (${template.id}) to ${recipient.email}: user ${userId} opted out`,
      )
      return
    }

    return this.sendEmail(template, variables, recipient)
  }

  async sendEmail(
    template: MailjetTemplate,
    variables: { [key: string]: string | string[] },
    recipient: Recipient,
  ): Promise<void> {
    if (!config.email.sendEmail) {
      this.logger.debug(
        `Email sending is disabled, not sending email "${
          template.name
        }" (${template.id}) to ${recipient.email} (variables: ${Object.entries(
          variables,
        )
          .map(([key, value]) => `${key}: ${value}`)
          .join(', ')})`,
      )
      return
    }

    const { subject, ...rest } = variables

    try {
      this.logger.log(`Sending email ${template.name} to ${recipient.name}: ${recipient.email}`)
      this.logger.log(`Variables: ${JSON.stringify(variables)}`)

      await this.mailjetClient.post('send', { version: 'v3.1' }).request({
        Messages: [{
          Subject: subject,
          From: { Email: config.email.fromEmail, Name: config.email.fromName },
          To: [{ Email: recipient.email, Name: recipient.name }],
          TemplateID: template.id,
          TemplateLanguage: true,
          Variables: rest,
        }],
      })

      this.logger.log(`Email ${template.name} sent successfully to ${recipient.email}`)
    }
    catch (error) {
      this.logger.error(`Failed to send email to ${recipient.email}:`, error)
      throw new Error(`Failed to send email: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}
