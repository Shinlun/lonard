import { EntityManager } from '@mikro-orm/core'
import { Injectable } from '@nestjs/common'
import { CreateNotificationDto, NotificationDto } from './contracts/notifications.contract'
import { Notification } from './notifications.entity'

@Injectable()
export class NotificationsService {
  constructor(private readonly em: EntityManager) {}

  async getNotificationsByMemberId(memberId: string): Promise<NotificationDto[]> {
    return this.em.find(Notification, {
      member: memberId,
      archivedAt: null,
    }, { orderBy: { createdAt: 'DESC' } })
  }

  async getNotificationsByTargetId(targetId: string): Promise<NotificationDto[]> {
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
    return notification
  }
}
