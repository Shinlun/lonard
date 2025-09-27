import { PaginationParams, SortingParams, TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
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
  UpdatePostDto,
  updatePostSchema,
} from './contracts/posts.contracts'
import { PostsService } from './posts.service'

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @TypedRoute.Get('search', postPaginatedSchema)
  async search(
    @PaginationParams(postPaginationQuerySchema) pagination: PostPagination,
    @SortingParams(postSortingSchema) sort: PostSorting,
    @TypedQuery('search', z.string()) search: string,
  ): Promise<PaginatedPostDto> {
    return this.postsService.search(pagination, sort, search)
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

    return this.postsService.getById(post.id)
  }

  @TypedRoute.Patch(':id', postSchema)
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updatePostSchema) body: UpdatePostDto,
  ): Promise<PostDto> {
    const post = await this.postsService.update(id, body)

    return this.postsService.getById(post.id)
  }
}
