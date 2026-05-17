import { CreateRequestContext, MikroORM } from '@mikro-orm/core'
import { EntityManager, FilterQuery } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { config } from '../../config/env.config'
import { User } from '../auth/auth.entity'
import { EmailService } from '../email/email.service'
import { RecapEmailOpts } from '../email/email.types'
import { Event } from '../events/events.entity'
import { Member } from '../members/members.entity'
import { Notification } from '../notifications/notifications.entity'
import { Post } from '../posts/entities/posts.entity'

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000

@Injectable()
export class RecapService {
  private readonly logger = new Logger(RecapService.name)

  constructor(
    private readonly em: EntityManager,
    // `orm` is required (by name) by @CreateRequestContext to fork the EM
    // for this non-request-scoped cron handler.
    private readonly orm: MikroORM,
    private readonly emailService: EmailService,
  ) {}

  @Cron(config.recap.cron, { name: 'weeklyRecap' })
  @CreateRequestContext()
  async sendWeeklyRecap(): Promise<void> {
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
    // App-side mm-dd filter: member count stays small in a family graph.
    const members = await this.em.find(
      Member,
      { birthDate: { $ne: null } },
      { fields: ['id', 'birthDate'] },
    )

    const window = new Set<string>()
    for (let i = 0; i < 7; i++) {
      const d = new Date(from.getTime() + i * 86_400_000)
      window.add(`${d.getMonth() + 1}-${d.getDate()}`)
    }

    return members.filter((m) => {
      if (!m.birthDate) {
        return false
      }
      const key = `${m.birthDate.getMonth() + 1}-${m.birthDate.getDate()}`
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
}
