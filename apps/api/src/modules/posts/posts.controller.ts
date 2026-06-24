import { PaginationParams, SortingParams, TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, NotFoundException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { PostAuthor } from '../auth/auth.decorator'
import {
  CreatePostDto,
  createPostSchema,
  PaginatedPostDto,
  PostDto,
  postPaginatedSchema,
  PostPagination,
  postPaginationQuerySchema,
  postSchema,
  PostSorting,
  postSortingSchema,
  PublishPostDto,
  publishPostSchema,
  UpdatePostDto,
  updatePostSchema,
} from './contracts/posts.contracts'
import { PostsService } from './posts.service'

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @TypedRoute.Get('', postPaginatedSchema)
  async getPosts(
    @PaginationParams(postPaginationQuerySchema) pagination: PostPagination,
    @SortingParams(postSortingSchema) sort: PostSorting,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PaginatedPostDto> {
    return this.postsService.getPosts(pagination, sort, session.user.member!.id)
  }

  @TypedRoute.Get('draft', postSchema)
  async getDraft(
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PostDto | null> {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }

    const draft = await this.postsService.getDraft(session.user.member.id, session.user.member.id)

    if (!draft) {
      throw new NotFoundException('POST_NOT_FOUND')
    }

    return draft
  }

  @TypedRoute.Get('search', postPaginatedSchema)
  async search(
    @PaginationParams(postPaginationQuerySchema) pagination: PostPagination,
    @SortingParams(postSortingSchema) sort: PostSorting,
    @TypedQuery('search', z.string()) search: string,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PaginatedPostDto> {
    return this.postsService.search(pagination, sort, search, session.user.member!.id)
  }

  @TypedRoute.Get(':id', postSchema)
  async getById(
    @TypedParam('id', z.uuid()) id: string,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PostDto> {
    return this.postsService.getById(id, session.user.member!.id, session.user.member!.id)
  }

  @TypedRoute.Post('', postSchema)
  async create(
    @TypedBody(createPostSchema) body: CreatePostDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PostDto> {
    const post = await this.postsService.create({
      ...body,
      authorId: session.user.member!.id,
    })

    return this.postsService.getById(post.id, session.user.member!.id, session.user.member!.id)
  }

  @TypedRoute.Patch(':id', postSchema)
  @PostAuthor({ source: 'params', key: 'id' })
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updatePostSchema) body: UpdatePostDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<PostDto> {
    const post = await this.postsService.update(id, body)

    return this.postsService.getById(post.id, session.user.member!.id, session.user.member!.id)
  }

  @TypedRoute.Patch(':id/publish', postSchema)
  @PostAuthor({ source: 'params', key: 'id' })
  async publish(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(publishPostSchema) body: PublishPostDto,
  ): Promise<PostDto> {
    return this.postsService.publish(id, body.event)
  }

  @TypedRoute.Delete(':id')
  @PostAuthor({ source: 'params', key: 'id' })
  async remove(
    @TypedParam('id', z.uuid()) id: string,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<void> {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }

    return this.postsService.remove(id)
  }
}
