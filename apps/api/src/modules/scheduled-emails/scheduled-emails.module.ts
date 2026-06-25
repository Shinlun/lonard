import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { User } from '../auth/auth.entity'
import { EmailModule } from '../email/email.module'
import { Event } from '../events/events.entity'
import { Member } from '../members/members.entity'
import { Notification } from '../notifications/notifications.entity'
import { Post } from '../posts/entities/posts.entity'
import { ScheduledEmailsService } from './scheduled-emails.service'

@Module({
  imports: [
    MikroOrmModule.forFeature([User, Post, Event, Notification, Member]),
    EmailModule,
  ],
  providers: [ScheduledEmailsService],
})
export class ScheduledEmailsModule {}
