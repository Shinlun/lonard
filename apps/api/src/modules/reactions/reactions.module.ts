import { Module } from '@nestjs/common'
import { NotificationsModule } from '../notifications/notifications.module'
import { PostsModule } from '../posts/posts.module'
import { ReactionsController } from './reactions.controller'
import { ReactionsService } from './reactions.service'

@Module({
  imports: [PostsModule, NotificationsModule],
  controllers: [ReactionsController],
  providers: [ReactionsService],
  exports: [ReactionsService],
})
export class ReactionsModule {}
