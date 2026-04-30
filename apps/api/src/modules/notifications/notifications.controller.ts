import { TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { Session } from '../auth/auth.decorator'
import { notificationBaseSchema, NotificationDto } from './contracts/notifications.contract'
import { NotificationsService } from './notifications.service'

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @TypedRoute.Get('', z.array(notificationBaseSchema))
  async getNotifications(@Session() session: LoggedInBetterAuthSession): Promise<NotificationDto[]> {
    return this.notificationsService.getNotificationsByMemberId(session.user.member!.id)
  }
}
