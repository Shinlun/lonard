import { Module } from '@nestjs/common'
import { MediaModule } from '../media/media.module'
import { CommentsController } from './comments.controller'
import { CommentsService } from './comments.service'
import { PostsController } from './posts.controller'
import { PostsService } from './posts.service'

@Module({
  imports: [
    MediaModule,
  ],
  controllers: [PostsController, CommentsController],
  providers: [PostsService, CommentsService],
  exports: [PostsService, CommentsService],
})
export class PostsModule {}
