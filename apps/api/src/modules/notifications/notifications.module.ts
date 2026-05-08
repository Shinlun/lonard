import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { NotificationsController } from './notifications.controller'
import { Notification } from './notifications.entity'
import { NotificationsService } from './notifications.service'
import { NotificationsWebsocket } from './notifications.websocket'

@Module({
  imports: [MikroOrmModule.forFeature([Notification])],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsWebsocket],
  exports: [NotificationsService, NotificationsWebsocket],
})
export class NotificationsModule {}
