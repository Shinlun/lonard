import { PaginationParams, TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, NotFoundException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { CommentAuthor } from '../auth/auth.decorator'
import {
  commentPaginatedSchema,
  commentSchema,
  CommentPaginationQueryDto,
  commentPaginationQuerySchema,
  CreateCommentDto,
  createCommentSchema,
  UpdateCommentDto,
  updateCommentSchema,
} from './contracts/comments.contract'
import { CommentsService } from './comments.service'

@Controller('posts')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @TypedRoute.Get(':postId/comments', commentPaginatedSchema)
  async findByPostId(
    @TypedParam('postId', z.uuid()) postId: string,
    @PaginationParams(commentPaginationQuerySchema) pagination: CommentPaginationQueryDto,
    @Session() session: LoggedInBetterAuthSession,
  ) {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }
    return this.commentsService.findByPostId(postId, pagination, session.user.member.id)
  }

  @TypedRoute.Post(':postId/comments', commentSchema)
  async create(
    @TypedParam('postId', z.uuid()) postId: string,
    @TypedBody(createCommentSchema) body: CreateCommentDto,
    @Session() session: LoggedInBetterAuthSession,
  ) {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }
    return this.commentsService.create(postId, session.user.member.id, body)
  }

  @TypedRoute.Patch(':postId/comments/:id', commentSchema)
  @CommentAuthor({ source: 'params', key: 'id' })
  async update(
    @TypedParam('postId', z.uuid()) _postId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateCommentSchema) body: UpdateCommentDto,
    @Session() session: LoggedInBetterAuthSession,
  ) {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }
    return this.commentsService.update(id, body, session.user.member.id)
  }

  @TypedRoute.Delete(':postId/comments/:id')
  @CommentAuthor({ source: 'params', key: 'id' })
  async remove(
    @TypedParam('postId', z.uuid()) _postId: string,
    @TypedParam('id', z.uuid()) id: string,
  ): Promise<void> {
    return this.commentsService.remove(id)
  }
}
