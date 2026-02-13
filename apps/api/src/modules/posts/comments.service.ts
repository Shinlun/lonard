import { EntityManager } from '@mikro-orm/core'
import { Injectable, NotFoundException } from '@nestjs/common'
import { MediaService } from '../media/media.service'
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

    await this.em.removeAndFlush(comment)
  }
}
