import { EntityManager } from '@mikro-orm/core'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { NotificationType } from '../notifications/notifications.entity'
import { NotificationsService } from '../notifications/notifications.service'
import { Comment } from '../posts/entities/comments.entity'
import { Post } from '../posts/entities/posts.entity'
import { CreateReactionDto, RemoveReactionDto } from './contracts/reactions.contract'
import { Reaction } from './entities/reactions.entity'

@Injectable()
export class ReactionsService {
  constructor(
    private readonly em: EntityManager,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(data: CreateReactionDto & { memberId: string }) {
    const existingReaction = await this.em.findOne(Reaction, {
      member: data.memberId,
      post: data.postId,
      comment: data.commentId,
      type: data.type,
    })

    if (existingReaction) {
      throw new BadRequestException('Cannot react multiple times to the same post or comment')
    }

    const reaction = this.em.create(Reaction, {
      type: data.type,
      createdAt: new Date(),
      updatedAt: new Date(),
      post: data.postId,
      comment: data.commentId,
      member: data.memberId,
    })

    await this.em.persistAndFlush(reaction)

    let reactedOn: Post | Comment | null = null
    if (data.postId) {
      reactedOn = await this.em.findOne(Post, { id: data.postId }, { populate: ['author'] })
    }
    else if (data.commentId) {
      reactedOn = await this.em.findOne(Comment, { id: data.commentId }, { populate: ['author'] })
    }

    const reactedOnAuthorId = reactedOn?.author?.id

    if (reactedOnAuthorId) {
      await this.createNotification(reaction.id, reactedOnAuthorId, data.memberId)
    }

    return reaction
  }

  async remove(data: RemoveReactionDto & { memberId: string }) {
    const reaction = await this.em.findOne(Reaction, {
      member: data.memberId,
      post: data.postId,
      comment: data.commentId,
      type: data.type,
    })

    if (!reaction) {
      throw new NotFoundException('Reaction not found')
    }

    const notifications = await this.notificationsService.getNotificationsByTargetId(reaction.id)
    for (const notification of notifications) {
      await this.notificationsService.remove(notification.id)
    }

    await this.em.removeAndFlush(reaction)
  }

  private async createNotification(targetId: string, memberId: string, authorId?: string) {
    if (authorId && memberId === authorId) {
      return
    }

    return this.notificationsService.create({
      type: NotificationType.NEW_REACTION,
      targetId,
      memberId,
    }, true)
  }
}
