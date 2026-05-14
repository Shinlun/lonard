import { Injectable, Logger } from '@nestjs/common'
import Mailjet from 'node-mailjet'
import { config } from '../../config/env.config'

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

  constructor() {
    this.mailjetClient = new Mailjet({
      apiKey: config.email.apiKey,
      apiSecret: config.email.apiSecret,
    })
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
