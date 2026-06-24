import { Module } from '@nestjs/common'
import { EmailModule } from '../email/email.module'
import { EventsModule } from '../events/events.module'
import { MediaModule } from '../media/media.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { CommentsController } from './comments.controller'
import { CommentsService } from './comments.service'
import { PostsController } from './posts.controller'
import { PostsService } from './posts.service'

@Module({
  imports: [
    MediaModule,
    NotificationsModule,
    EmailModule,
    EventsModule,
  ],
  controllers: [PostsController, CommentsController],
  providers: [PostsService, CommentsService],
  exports: [PostsService, CommentsService],
})
export class PostsModule {}
