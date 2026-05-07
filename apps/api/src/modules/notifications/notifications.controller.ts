import { TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, Param } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { Session } from '../auth/auth.decorator'
import { NotificationDto, notificationsSchema } from './contracts/notifications.contract'
import { NotificationsService } from './notifications.service'

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @TypedRoute.Get('', notificationsSchema)
  async getNotifications(@Session() session: LoggedInBetterAuthSession): Promise<NotificationDto[]> {
    const notifications = await this.notificationsService.getNotificationsByMemberId(session.user.member!.id)

    const mappedNotifications = await Promise.all(
      notifications.map(
        notification => this.notificationsService.toDto(notification),
      ),
    )

    return mappedNotifications.filter((notif): notif is NotificationDto => notif !== undefined)
  }

  @TypedRoute.Patch(':id/archive')
  async archiveNotification(@TypedParam('id', z.uuid()) id: string): Promise<void> {
    await this.notificationsService.archive(id)
  }

  @TypedRoute.Patch('archive')
  async archiveNotifications(@Session() session: LoggedInBetterAuthSession): Promise<void> {
    await this.notificationsService.archiveByMemberId(session.user.member!.id)
  }
}
