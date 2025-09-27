import { EntityManager, FilterQuery, wrap } from '@mikro-orm/core'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { mediaToDto } from '../media/mappers/media.mapper'
import { MediaService } from '../media/media.service'
import { CreatePostDto, PaginatedPostDto, PostDto, PostPagination, PostSorting, UpdatePostDto } from './contracts/posts.contracts'
import { Post } from './entities/posts.entity'
import { commentToDto } from './mappers/comments.mapper'
import { postToDto } from './mappers/posts.mapper'

const postPopulate = [
  'author',
  'author.avatar',
  'medias',
  'comments',
  'comments.author',
  'comments.author.avatar',
  'reactions',
  'reactions.member',
  'reactions.member.avatar',
] as const

@Injectable()
export class PostsService {
  constructor(
    private readonly em: EntityManager,
    private readonly mediaService: MediaService,
  ) {}

  async getById(id: string): Promise<PostDto> {
    const post = await this.em.findOne(Post, { id }, { populate: postPopulate })
    if (!post) {
      throw new NotFoundException('Post not found')
    }
    return this.getPostDto(post)
  }

  async search(pagination: PostPagination, sort: PostSorting, search: string): Promise<PaginatedPostDto> {
    const where: FilterQuery<Post> = {}
    const orderBy: Record<string, 'ASC' | 'DESC'> = {}

    if (search) {
      where.$or = [
        { title: { $ilike: `%${search}%` } },
        { author: { firstName: { $ilike: `%${search}%` } } },
        { author: { lastName: { $ilike: `%${search}%` } } },
        { author: { nickname: { $ilike: `%${search}%` } } },
      ]

      // Don't look in the content if the search string is too short
      if (search.length > 3) {
        where.$or.push({ content: { $ilike: `%${search}%` } })
      }
    }

    if (sort?.length) {
      sort.forEach((sortItem) => {
        orderBy[sortItem.property] = sortItem.direction.toUpperCase() as
        | 'ASC'
        | 'DESC'
      })
    }
    if (!orderBy.createdAt) {
      orderBy.createdAt = 'DESC'
    }

    const [posts, total] = await this.em.findAndCount(Post, where, {
      orderBy,
      limit: pagination.pageSize,
      offset: pagination.offset,
      populate: postPopulate,
    })

    return {
      data: await this.getPostsDtos(posts),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: posts.length === pagination.pageSize,
      },
    }
  }

  async create(data: CreatePostDto & { authorId: string }): Promise<Post> {
    if (!data.content && !data.mediaIds?.length) {
      throw new BadRequestException('POST_CANNOT_BE_EMPTY')
    }

    const post = new Post()

    wrap(post).assign({
      title: data.title,
      content: data.content,
      author: data.authorId,
      medias: data.mediaIds || [],
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { em: this.em })

    await this.em.persistAndFlush(post)

    return post
  }

  async update(id: string, data: UpdatePostDto): Promise<Post> {
    const post = await this.em.findOne(Post, { id }, { populate: postPopulate })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const { mediaIds, ...payload } = data

    this.em.assign(post, payload)

    if (mediaIds?.length) {
      this.em.assign(post, { medias: mediaIds })
    }

    await this.em.flush()

    return post
  }

  private async getPostDto(post: Post): Promise<PostDto> {
    const commentDtos = []
    for (const comment of post.comments) {
      const authorAvatarUrl = comment?.author?.avatar ? await this.mediaService.getFileUrl(comment.author.avatar.id) : undefined

      commentDtos.push(commentToDto(comment, authorAvatarUrl))
    }

    const mediaDtos = []
    for (const media of post.medias) {
      const mediaUrl = await this.mediaService.getFileUrl(media.id)

      mediaDtos.push(mediaToDto(media, mediaUrl))
    }

    const authorAvatarUrl = post?.author?.avatar ? await this.mediaService.getFileUrl(post.author.avatar.id) : undefined

    return postToDto(post, commentDtos, mediaDtos, authorAvatarUrl)
  }

  private async getPostsDtos(posts: Post[]): Promise<PostDto[]> {
    return Promise.all(posts.map(this.getPostDto))
  }
}
