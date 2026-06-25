import { EntityManager } from '@mikro-orm/core'
import { Injectable, NotFoundException } from '@nestjs/common'
import { MediaService } from '../media/media.service'
import { NotificationType } from '../notifications/notifications.entity'
import { NotificationsService } from '../notifications/notifications.service'
import {
  CommentDto,
  CommentPaginatedDto,
  CommentPaginationQueryDto,
  CreateCommentDto,
  UpdateCommentDto,
} from './contracts/comments.contract'
import { Comment } from './entities/comments.entity'
import { Post } from './entities/posts.entity'
import { commentToDto } from './mappers/comments.mapper'

const commentPopulate = [
  'author',
  'author.avatar',
  'reactions',
  'reactions.member',
  'reactions.member.avatar',
] as const

@Injectable()
export class CommentsService {
  constructor(
    private readonly em: EntityManager,
    private readonly mediaService: MediaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findByPostId(
    postId: string,
    pagination: CommentPaginationQueryDto,
    memberId?: string,
  ): Promise<CommentPaginatedDto> {
    const post = await this.em.findOne(Post, {
      id: postId,
      publishedAt: { $ne: null },
    })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const [comments, total] = await this.em.findAndCount(
      Comment,
      { post: { id: postId } },
      {
        orderBy: { createdAt: 'DESC' },
        limit: pagination.pageSize,
        offset: pagination.offset,
        populate: commentPopulate,
      },
    )

    const commentDtos = await Promise.all(
      comments.map(async (comment) => {
        const authorAvatarUrl = comment.author?.avatar
          ? await this.mediaService.getFileUrl(comment.author.avatar.id)
          : undefined
        return commentToDto(comment, authorAvatarUrl, memberId)
      }),
    )

    return {
      data: commentDtos,
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: total > pagination.offset + pagination.pageSize,
      },
    }
  }

  async create(postId: string, authorId: string, body: CreateCommentDto): Promise<CommentDto> {
    const post = await this.em.findOne(Post, {
      id: postId,
      publishedAt: { $ne: null },
    })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const comment = this.em.create(Comment, {
      content: body.content,
      post: postId,
      author: authorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await this.em.persistAndFlush(comment)

    // Add new comment notification
    const postAuthorId = post.author?.id
    if (postAuthorId) {
      await this.createNewCommentNotification(comment.id, postAuthorId, authorId)
    }

    // Add mentions notifications
    const content = comment.content
    if (content) {
      await this.createMentionsNotifications(content, comment.id, authorId)
    }

    return this.getById(comment.id, authorId)
  }

  async getById(id: string, memberId?: string): Promise<CommentDto> {
    const comment = await this.em.findOne(Comment, { id }, { populate: commentPopulate })

    if (!comment) {
      throw new NotFoundException('Comment not found')
    }

    const authorAvatarUrl = comment.author?.avatar
      ? await this.mediaService.getFileUrl(comment.author.avatar.id)
      : undefined
    return commentToDto(comment, authorAvatarUrl, memberId)
  }

  async update(id: string, body: UpdateCommentDto, memberId?: string): Promise<CommentDto> {
    const comment = await this.em.findOne(Comment, { id }, { populate: commentPopulate })

    if (!comment) {
      throw new NotFoundException('Comment not found')
    }

    comment.content = body.content
    await this.em.flush()

    // Add mentions notifications
    const content = comment.content
    if (content) {
      await this.createMentionsNotifications(content, comment.id, comment.author?.id)
    }

    const authorAvatarUrl = comment.author?.avatar
      ? await this.mediaService.getFileUrl(comment.author.avatar.id)
      : undefined
    return commentToDto(comment, authorAvatarUrl, memberId)
  }

  async remove(id: string): Promise<void> {
    const comment = await this.em.findOne(Comment, { id })

    if (!comment) {
      throw new NotFoundException('Comment not found')
    }

    const notifications = await this.notificationsService.getNotificationsByTargetId(id)
    for (const notification of notifications) {
      await this.notificationsService.remove(notification.id)
    }

    await this.em.removeAndFlush(comment)
  }

  private async createMentionsNotifications(content: string, commentId: string, authorId?: string): Promise<void> {
    const mentions = content?.match(/\[(@[^\]]+)\]\([^)]+\)/g) ?? []
    const mentionIds = [...new Set(mentions.map(mention => mention.match(/\/members\/([^\]]+)\)/)?.[1]).filter(Boolean) as string[])]

    for (const mentionId of mentionIds) {
      if (authorId && mentionId === authorId) {
        continue
      }

      await this.notificationsService.create({
        type: NotificationType.MENTIONED_IN_COMMENT,
        targetId: commentId,
        memberId: mentionId,
      }, true)
    }
  }

  private async createNewCommentNotification(commentId: string, memberId: string, authorId?: string): Promise<void> {
    if (authorId && memberId === authorId) {
      return
    }

    await this.notificationsService.create({
      type: NotificationType.NEW_COMMENT,
      targetId: commentId,
      memberId,
    }, true)
  }
}
