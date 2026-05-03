import { TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { Session } from '../auth/auth.decorator'
import { NotificationDto, notificationSchema } from './contracts/notifications.contract'
import { NotificationsService } from './notifications.service'

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @TypedRoute.Get('', z.array(notificationSchema))
  async getNotifications(@Session() session: LoggedInBetterAuthSession): Promise<NotificationDto[]> {
    const notifications = await this.notificationsService.getNotificationsByMemberId(session.user.member!.id)

    const mappedNotifications = await Promise.all(
      notifications.map(
        notification => this.notificationsService.toDto(notification),
      ),
    )

    console.log({ mappedNotifications })

    return mappedNotifications.filter((notif): notif is NotificationDto => notif !== undefined)
  }
}
