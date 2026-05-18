import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import { I18nService } from 'nestjs-i18n'
import Mailjet from 'node-mailjet'
import { config } from '../../config/env.config'
import { UiPreferences, User } from '../auth/auth.entity'
import { EmailOpts, EmailTemplates, EmailVariables, RecapEmailVariables } from './email.types'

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
      case 'recap':
        return config.email.templates.recap
      case 'registration':
      case 'reset-password':
      case 'new-post-with-title':
      case 'new-post-without-title':
      case 'new-album':
      case 'event-reminder':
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
      case config.email.templates.recap:
        variables = this.getRecapTemplateVariables(lang, customArgs as RecapEmailVariables)
        break
      case config.email.templates.base:
      default: {
        const { url, ...rest } = customArgs
        // Coerce nullish placeholder values to '' so optional variables don't
        // surface as the literal string "undefined" in interpolated output.
        const safeArgs = Object.fromEntries(
          Object.entries(rest).map(([k, v]) => [k, v ?? '']),
        )
        const paragraphs = this.i18n.t(`${template}.paragraphs`, { lang, args: safeArgs }) as string[]
        variables = {
          subject: this.i18n.t(`${template}.subject`, { lang, args: safeArgs }),
          tagline: this.i18n.t(`${template}.tagline`, { lang, args: safeArgs }),
          // Skip paragraphs whose placeholders resolved to empty content so
          // wrapper markup around an empty optional value doesn't render.
          paragraphs: paragraphs.filter(p => p.replace(/<[^>]*>/g, '').trim().length > 0),
          button: this.i18n.t(`${template}.button`, { lang }),
          url,
        }
        break
      }
    }
    return variables
  }

  private getRecapTemplateVariables(
    lang: UiPreferences['language'],
    args: RecapEmailVariables,
  ): Record<string, string | string[]> {
    const result: Record<string, string | string[]> = {
      subject: this.i18n.t('recap.subject', { lang }),
      tagline: this.i18n.t('recap.tagline', { lang }),
    }

    let isFirstSection = true

    const postsCount = args.postsCount ?? 0
    if (postsCount > 0) {
      result.lastWeekHeading = recapHeading(
        this.i18n.t('recap.lastWeekHeading', { lang }),
        !isFirstSection,
      )
      isFirstSection = false
      result.lastWeekBody = recapBody(
        this.i18n.t('recap.lastWeekBody', { lang, args: { count: postsCount } }),
      )
      result.thisWeekSeePosts = recapButton(
        args.postsUrl ?? '',
        this.i18n.t('recap.thisWeekSeePosts', { lang }),
      )
    }

    const eventsCount = args.eventsCount ?? 0
    const birthdaysCount = args.birthdaysCount ?? 0
    if (eventsCount > 0 || birthdaysCount > 0) {
      result.thisWeekHeading = recapHeading(
        this.i18n.t('recap.thisWeekHeading', { lang }),
        !isFirstSection,
      )
      isFirstSection = false
      if (eventsCount > 0) {
        result.thisWeekEvents = recapBody(
          this.i18n.t('recap.thisWeekEvents', { lang, args: { count: eventsCount } }),
        )
      }
      if (birthdaysCount > 0) {
        result.thisWeekBirthdays = recapBody(
          this.i18n.t('recap.thisWeekBirthdays', { lang, args: { count: birthdaysCount } }),
        )
      }
      result.thisWeekSeeCalendar = recapButton(
        args.calendarUrl ?? '',
        this.i18n.t('recap.thisWeekSeeCalendar', { lang }),
      )
    }

    const notificationsCount = args.notificationsCount ?? 0
    if (notificationsCount > 0) {
      result.notificationsHeading = recapHeading(
        this.i18n.t('recap.notificationsHeading', { lang }),
        !isFirstSection,
      )
      isFirstSection = false
      result.notificationsBody = recapBody(
        this.i18n.t('recap.notificationsBody', { lang, args: { count: notificationsCount } }),
      )
      result.thisWeekSeeNotifications = recapButton(
        args.notificationsUrl ?? '',
        this.i18n.t('recap.thisWeekSeeNotifications', { lang }),
      )
    }

    return result
  }
}

// ---------------------------------------------------------------------------
// Recap HTML helpers
//
// Each Mailjet variable is interpolated as-is into the recap template, so we
// wrap content with inline styles here (email clients ignore <style> blocks
// inconsistently).
// ---------------------------------------------------------------------------

const RECAP_TEXT_COLOR = '#57585E'
const RECAP_BUTTON_COLOR = '#414141'
const RECAP_DIVIDER_COLOR = '#e5e5e5'

function recapDivider(): string {
  return `<hr style="border:none;border-top:1px solid ${RECAP_DIVIDER_COLOR};margin:20px 0;">`
}

function recapHeading(text: string, withDivider: boolean): string {
  const divider = withDivider ? recapDivider() : ''
  return `${divider}<h4 style="margin:16px 0 8px;font-size:15px;font-weight:600;line-height:1.4;color:${RECAP_TEXT_COLOR};">${text}</h4>`
}

function recapBody(text: string): string {
  return `<p style="margin:0 0 6px;font-size:15px;line-height:1.6;color:${RECAP_TEXT_COLOR};">${text}</p>`
}

// Centered block button. Uses the nested-table pattern (outer 100% width table
// with `align="center"` on the td) which is the most reliable way to center a
// shrink-to-fit button across Outlook / Gmail / Apple Mail.
function recapButton(url: string, label: string): string {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin:12px 0 8px;"><tr><td align="center" style="text-align:center;"><table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center"><tr><td style="background-color:${RECAP_BUTTON_COLOR};border-radius:3px;"><a href="${url}" style="display:inline-block;padding:10px 20px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:400;line-height:1;text-transform:uppercase;letter-spacing:0.5px;">${label.toUpperCase()}</a></td></tr></table></td></tr></table>`
}
