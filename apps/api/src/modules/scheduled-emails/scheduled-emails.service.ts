import { CreateRequestContext, MikroORM } from '@mikro-orm/core'
import { EntityManager, FilterQuery } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import * as Sentry from '@sentry/node'
import { addDays, endOfDay, format, startOfDay } from 'date-fns'
import { I18nService } from 'nestjs-i18n'
import { config } from '../../config/env.config'
import { UiPreferences, User } from '../auth/auth.entity'
import { EmailService } from '../email/email.service'
import { EventReminderEmailOpts, RecapEmailOpts } from '../email/email.types'
import { Event, EventType } from '../events/events.entity'
import { Member } from '../members/members.entity'
import { Notification } from '../notifications/notifications.entity'
import { Post } from '../posts/entities/posts.entity'

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_DESCRIPTION_LENGTH = 200
const MAX_GUESTS_DISPLAYED = 5

const REMINDER_TEXT_COLOR = '#57585E'

@Injectable()
export class ScheduledEmailsService {
  private readonly logger = new Logger(ScheduledEmailsService.name)

  constructor(
    private readonly em: EntityManager,
    // `orm` is required (by name) by @CreateRequestContext to fork the EM
    // for this non-request-scoped cron handler.
    private readonly orm: MikroORM,
    private readonly emailService: EmailService,
    private readonly i18n: I18nService,
  ) {}

  // Cron handlers run outside the HTTP request pipeline, so uncaught errors
  // never reach the global exception filter. Report them to Sentry (tagged with
  // the job name) so scheduled failures aren't silent.
  private async runScheduled(name: string, task: () => Promise<void>): Promise<void> {
    try {
      await task()
    }
    catch (error) {
      this.logger.error(`Scheduled task "${name}" failed`, error)
      Sentry.withScope((scope) => {
        scope.setTag('cron', name)
        Sentry.captureException(error)
      })
    }
  }

  @Cron(config.scheduledEmails.weeklyRecap.cron, { name: 'weeklyRecap' })
  @CreateRequestContext()
  async sendWeeklyRecap(): Promise<void> {
    await this.runScheduled('weeklyRecap', () => this.dispatchWeeklyRecap())
  }

  private async dispatchWeeklyRecap(): Promise<void> {
    this.logger.log('Starting weekly recap dispatch')

    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - ONE_WEEK_MS)
    const oneWeekAhead = new Date(now.getTime() + ONE_WEEK_MS)

    // Globals (same for every recipient)
    const globalPostsCount = await this.em.count(Post, {
      publishedAt: { $ne: null, $gte: oneWeekAgo, $lte: now },
    })
    const birthdaysCount = await this.countUpcomingBirthdays(now)

    // Opted-in recipients. emailPreferences is jsonb; matching the existing
    // notifyNewPost pattern we filter in app code rather than via a jsonb where.
    const users = await this.em.find(
      User,
      {},
      {
        fields: ['id', 'email', 'name', 'uiPreferences', 'emailPreferences', 'member'],
        populate: ['member'],
      },
    )
    const recipients = users.filter(u => u.emailPreferences.recaps)

    if (recipients.length === 0) {
      this.logger.log('No users opted in to recap emails')
      return
    }

    const opts: RecapEmailOpts[] = []
    for (const user of recipients) {
      const memberId = user.member?.id

      // Posts authored by the recipient shouldn't count in their own recap.
      const ownPostsCount = memberId
        ? await this.em.count(Post, {
            publishedAt: { $ne: null, $gte: oneWeekAgo, $lte: now },
            author: { id: memberId },
          })
        : 0
      const postsCount = globalPostsCount - ownPostsCount

      const eventsCount = memberId
        ? await this.em.count(Event, this.eventsVisibleTo(memberId, now, oneWeekAhead))
        : 0

      const notificationsCount = memberId
        ? await this.em.count(Notification, { member: memberId, archivedAt: null })
        : 0

      if (!postsCount && !eventsCount && !birthdaysCount && !notificationsCount) {
        continue
      }

      opts.push({
        template: 'recap',
        variables: {
          url: config.clients.webApp.url,
          postsCount,
          eventsCount,
          birthdaysCount,
          notificationsCount,
          postsUrl: `${config.clients.webApp.url}/posts`,
          calendarUrl: `${config.clients.webApp.url}/calendar`,
          notificationsUrl: `${config.clients.webApp.url}/`,
        },
        recipient: {
          id: user.id,
          email: user.email,
          name: user.name,
          language: user.uiPreferences.language,
        },
      })
    }

    if (opts.length === 0) {
      this.logger.log('No recap emails to send this week (all opted-in users had empty recaps)')
      return
    }

    await this.emailService.sendEmails(opts)
    this.logger.log(`Sent ${opts.length} recap emails`)
  }

  private async countUpcomingBirthdays(from: Date): Promise<number> {
    // Birthdays on the calendar are BIRTHDAY events (recurring yearly), not
    // Member.birthDate. Count from the same source so the recap matches the calendar.
    const events = await this.em.find(
      Event,
      { type: EventType.BIRTHDAY },
      { fields: ['id', 'startDate'] },
    )

    const window = new Set<string>()
    for (let i = 0; i < 7; i++) {
      const d = new Date(from.getTime() + i * 86_400_000)
      window.add(`${d.getMonth() + 1}-${d.getDate()}`)
    }

    return events.filter((e) => {
      const key = `${e.startDate.getMonth() + 1}-${e.startDate.getDate()}`
      return window.has(key)
    }).length
  }

  private eventsVisibleTo(memberId: string, from: Date, to: Date): FilterQuery<Event> {
    return {
      $and: [
        {
          $or: [
            { public: true },
            { createdBy: { id: memberId } },
            { guests: { id: memberId } },
          ],
        },
        {
          $or: [
            { startDate: { $gte: from, $lte: to } },
            { endDate: { $gte: from, $lte: to } },
            { startDate: { $lte: from }, endDate: { $gte: to } },
          ],
        },
      ],
    }
  }

  @Cron(config.scheduledEmails.eventReminders.cron, { name: 'eventReminders' })
  @CreateRequestContext()
  async sendEventReminders(): Promise<void> {
    await this.runScheduled('eventReminders', () => this.dispatchEventReminders())
  }

  private async dispatchEventReminders(): Promise<void> {
    this.logger.log('Starting event reminders dispatch')

    const tomorrow = addDays(new Date(), 1)
    const from = startOfDay(tomorrow)
    const to = endOfDay(tomorrow)

    // Recurring events are not expanded (consistent with sendWeeklyRecap).
    const events = await this.em.find(
      Event,
      {
        type: { $nin: [EventType.BIRTHDAY, EventType.ANNIVERSARY] },
        startDate: { $gte: from, $lte: to },
      },
      { populate: ['createdBy', 'guests'] },
    )

    if (events.length === 0) {
      this.logger.log('No non-birthday events starting tomorrow')
      return
    }

    const users = await this.em.find(
      User,
      {},
      {
        fields: ['id', 'email', 'name', 'uiPreferences', 'emailPreferences', 'member'],
        populate: ['member'],
      },
    )
    const recipients = users.filter(u => u.emailPreferences.eventsReminders && u.member)

    if (recipients.length === 0) {
      this.logger.log('No users opted in to event reminder emails')
      return
    }

    const opts: EventReminderEmailOpts[] = []
    for (const user of recipients) {
      const memberId = user.member!.id
      for (const event of events) {
        if (!this.isEventVisibleTo(event, memberId)) {
          continue
        }

        opts.push({
          template: 'event-reminder',
          variables: {
            url: `${config.clients.webApp.url}/calendar?event=${event.id}`,
            title: event.title,
            content: this.buildEventReminderContent(event, user.uiPreferences.language),
            description: this.formatEventDescription(event.description),
          },
          recipient: {
            id: user.id,
            email: user.email,
            name: user.name,
            language: user.uiPreferences.language,
          },
        })
      }
    }

    if (opts.length === 0) {
      this.logger.log('No event reminders to send (no opted-in user has a visible event tomorrow)')
      return
    }

    await this.emailService.sendEmails(opts)
    this.logger.log(`Sent ${opts.length} event reminder emails`)
  }

  private isEventVisibleTo(event: Event, memberId: string): boolean {
    if (event.public) {
      return true
    }
    if (event.createdBy.id === memberId) {
      return true
    }
    return event.guests.getItems().some(g => g.id === memberId)
  }

  private buildEventReminderContent(event: Event, lang: UiPreferences['language']): string {
    const lines: string[] = []

    if (!event.public) {
      lines.push(`${this.i18n.t('event-reminder.privateLabel', { lang })}`)
    }

    lines.push(this.formatEventWhen(event, lang))

    if (!event.public) {
      lines.push(this.formatEventGuests(event, lang))
    }

    return `<span style="font-size:15px;line-height:1.6;color:${REMINDER_TEXT_COLOR};">${lines.join('<br/>')}</span>`
  }

  private formatEventWhen(event: Event, lang: UiPreferences['language']): string {
    const time = event.allDay
      ? (this.i18n.t('event-reminder.allDay', { lang }) as string)
      : (this.i18n.t('event-reminder.timeRange', {
          lang,
          args: { start: format(event.startDate, 'HH:mm'), end: format(event.endDate, 'HH:mm') },
        }) as string)
    return this.i18n.t('event-reminder.whenLabel', { lang, args: { time } }) as string
  }

  private formatEventDescription(description: string | null): string | undefined {
    if (!description) {
      return
    }
    // Strip mention markdown like `[@Baekin](/members/<uuid>)` to plain `@Baekin`
    // before truncating so the visible character count matches the email output.
    const stripped = description.replace(/\[(@[^\]]+)\]\([^)]*\)/g, '$1')
    const flat = stripped.replace(/\s+/g, ' ').trim()
    if (!flat) {
      return
    }
    const truncated = flat.length > MAX_DESCRIPTION_LENGTH
      ? `${flat.slice(0, MAX_DESCRIPTION_LENGTH)}\u2026`
      : flat
    return escapeHtml(truncated)
  }

  private formatEventGuests(event: Event, lang: UiPreferences['language']): string {
    // Event author is always part of the attendee list, listed first and
    // deduplicated against the explicit guest collection.
    const guestItems = event.guests.getItems()
    const ordered: Member[] = [event.createdBy]
    for (const guest of guestItems) {
      if (guest.id !== event.createdBy.id) {
        ordered.push(guest)
      }
    }

    const displayed = ordered
      .slice(0, MAX_GUESTS_DISPLAYED)
      .map(m => escapeHtml(`${m.firstName} ${m.lastName}`))
      .join(', ')

    const remaining = ordered.length - MAX_GUESTS_DISPLAYED
    const names = remaining > 0
      ? `${displayed} ${this.i18n.t('event-reminder.andMore', { lang, args: { count: remaining } })}`
      : displayed

    return this.i18n.t('event-reminder.guestsLabel', { lang, args: { names } }) as string
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
