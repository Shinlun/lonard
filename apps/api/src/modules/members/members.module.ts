import { forwardRef, Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { EventsModule } from '../events/events.module'
import { MediaModule } from '../media/media.module'
import { PostsModule } from '../posts/posts.module'
import { RelationsModule } from '../relations/relations.module'
import { UsersModule } from '../users/users.module'
import { MembersController } from './members.controller'
import { MembersService } from './members.service'

@Module({
  imports: [
    RelationsModule,
    MediaModule,
    UsersModule,
    PostsModule,
    EventsModule,
    forwardRef(() => AuthModule),
  ],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}
