import { EntityManager } from '@mikro-orm/core'
import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { Event } from '../events/events.entity'
import { Comment } from '../posts/entities/comments.entity'
import { Post } from '../posts/entities/posts.entity'
import { Reaction } from '../reactions/entities/reactions.entity'
import { CreateNotificationDto, NotificationDto } from './contracts/notifications.contract'
import { notificationToDto } from './mappers/notifications.mapper'
import { Notification, NotificationType } from './notifications.entity'
import { NotificationsWebsocket } from './notifications.websocket'

@Injectable()
export class NotificationsService {
  constructor(
    private readonly em: EntityManager,
    @Inject(forwardRef(() => NotificationsWebsocket))
    private readonly notificationsWebsocket: NotificationsWebsocket,
  ) {}

  async getNotificationsByMemberId(memberId: string): Promise<Notification[]> {
    return this.em.find(Notification, {
      member: memberId,
      archivedAt: null,
    }, { orderBy: { createdAt: 'DESC' } })
  }

  async getNotificationsByTargetId(targetId: string): Promise<Notification[]> {
    return this.em.find(Notification, {
      targetId,
      archivedAt: null,
    }, { orderBy: { createdAt: 'DESC' } })
  }

  async create(data: CreateNotificationDto, skipIfExists: boolean = false): Promise<Notification> {
    if (skipIfExists) {
      const existingNotification = await this.em.findOne(Notification, {
        targetId: data.targetId,
        member: data.memberId,
        type: data.type,
        archivedAt: null,
      })

      if (existingNotification) {
        return existingNotification
      }
    }

    const notification = this.em.create(Notification, {
      type: data.type,
      targetId: data.targetId,
      member: data.memberId,
      createdAt: new Date(),
    })

    await this.em.persistAndFlush(notification)

    this.notificationsWebsocket.sendNewNotification(notification)

    return notification
  }

  async remove(id: string): Promise<void> {
    const notification = await this.em.findOne(Notification, { id })
    if (!notification) {
      throw new NotFoundException('Notification not found')
    }

    this.notificationsWebsocket.sendDeleteNotification(notification)
    this.em.remove(notification)
    await this.em.flush()
  }

  async archive(id: string): Promise<void> {
    const notification = await this.em.findOne(Notification, { id })
    if (!notification) {
      throw new NotFoundException('Notification not found')
    }

    this.em.assign(notification, { archivedAt: new Date() })
    await this.em.flush()
  }

  async archiveByMemberId(memberId: string): Promise<void> {
    const notifications = await this.em.find(Notification, { member: memberId, archivedAt: null })

    for (const notification of notifications) {
      this.em.assign(notification, { archivedAt: new Date() })
    }

    await this.em.flush()
  }

  async toDto(notification: Notification): Promise<NotificationDto | undefined> {
    let comment: Comment | undefined
    let post: Post | undefined
    let event: Event | undefined
    let reaction: Reaction | undefined
    let reactedOn: Post | Comment | undefined
    switch (notification.type) {
      case NotificationType.MENTIONED_IN_POST:
        post = await this.em.findOne(Post, { id: notification.targetId }, { populate: ['author'] }) ?? undefined
        break
      case NotificationType.NEW_COMMENT:
      case NotificationType.MENTIONED_IN_COMMENT:
        comment = await this.em.findOne(Comment, { id: notification.targetId }, { populate: ['author', 'post'] }) ?? undefined
        break
      case NotificationType.MENTIONED_IN_EVENT:
        event = await this.em.findOne(Event, { id: notification.targetId }, { populate: ['createdBy'] }) ?? undefined
        break
      case NotificationType.NEW_REACTION:
        reaction = await this.em.findOne(Reaction, { id: notification.targetId }, { populate: ['member'] }) ?? undefined
        reactedOn = reaction?.post
          ? await this.em.findOne(Post, { id: reaction.post.id }, { populate: ['author'] }) ?? undefined
          : reaction?.comment
            ? await this.em.findOne(Comment, { id: reaction.comment.id }, { populate: ['author'] }) ?? undefined
            : undefined
        break
        // eslint-disable-next-line no-duplicate-case
      case NotificationType.MENTIONED_IN_EVENT:
      case NotificationType.INVITED_TO_EVENT:
        event = await this.em.findOne(Event, { id: notification.targetId }, { populate: ['createdBy'] }) ?? undefined
        break
      default:
        throw new Error('Notification type not supported')
    }

    return notificationToDto(notification, post, comment, event, reaction, reactedOn)
  }
}
