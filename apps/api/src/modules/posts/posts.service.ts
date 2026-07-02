import { EntityManager, FilterQuery, wrap } from '@mikro-orm/core'
import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import { config } from '../../config/env.config'
import { User } from '../auth/auth.entity'
import { EmailService } from '../email/email.service'
import { NewPostEmailOpts } from '../email/email.types'
import { EventType } from '../events/events.entity'
import { EventsService } from '../events/events.service'
import { MediaService } from '../media/media.service'
import { NotificationType } from '../notifications/notifications.entity'
import { NotificationsService } from '../notifications/notifications.service'
import { CreatePostDto, PaginatedPostDto, PostDto, PostPagination, PostSorting, PublishPostDto, UpdatePostDto } from './contracts/posts.contracts'
import { Comment } from './entities/comments.entity'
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
  'comments.reactions',
  'comments.reactions.member',
  'reactions',
  'reactions.member',
  'reactions.member.avatar',
  'event',
] as const

const postPopulateWithoutComments = [
  'author',
  'author.avatar',
  'medias',
  'reactions',
  'reactions.member',
  'reactions.member.avatar',
  'event',
] as const

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name)

  constructor(
    private readonly em: EntityManager,
    private readonly mediaService: MediaService,
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
    private readonly eventsService: EventsService,
  ) {}

  async getById(id: string, authorId?: string, memberId?: string): Promise<PostDto> {
    const post = await this.em.findOne(Post, {
      id,
      $or: [
        { publishedAt: { $ne: null } },
        { author: { id: authorId } },
      ],
    }, { populate: postPopulateWithoutComments })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const commentCount = await this.em.count(Comment, { post: { id: post.id } })
    const hasCommented = memberId
      ? !!(await this.em.findOne(Comment, { post: { id: post.id }, author: { id: memberId } }))
      : false

    return this.getPostDto(post, memberId, { commentCount, hasCommented })
  }

  async getDraft(authorId: string, memberId?: string): Promise<PostDto | null> {
    const post = await this.em.findOne(Post, {
      author: { id: authorId },
      publishedAt: null,
    }, { populate: postPopulate })

    return post ? this.getPostDto(post, memberId) : null
  }

  async getPosts(pagination: PostPagination, sort: PostSorting, memberId?: string): Promise<PaginatedPostDto> {
    const orderBy: Record<string, 'ASC' | 'DESC'> = {}

    if (sort?.length) {
      sort.forEach((sortItem) => {
        orderBy[sortItem.property] = sortItem.direction.toUpperCase() as
        | 'ASC'
        | 'DESC'
      })
    }
    if (!orderBy.publishedAt) {
      orderBy.publishedAt = 'DESC'
    }

    const [posts, total] = await this.em.findAndCount(Post, { publishedAt: { $ne: null } }, {
      orderBy,
      limit: pagination.pageSize,
      offset: pagination.offset,
      populate: postPopulate,
    })

    return {
      data: await this.getPostsDtos(posts, memberId),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: pagination.offset + pagination.pageSize < total,
      },
    }
  }

  async search(pagination: PostPagination, sort: PostSorting, search: string, memberId?: string): Promise<PaginatedPostDto> {
    const where: FilterQuery<Post> = { publishedAt: { $ne: null } }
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
    if (!orderBy.publishedAt) {
      orderBy.publishedAt = 'DESC'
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
      data: await this.getPostsDtos(posts, memberId),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: pagination.offset + pagination.pageSize < total,
      },
    }
  }

  async getByAuthorId(authorId: string, pagination: PostPagination): Promise<PaginatedPostDto> {
    const [posts, total] = await this.em.findAndCount(Post, { author: { id: authorId } }, {
      limit: pagination.pageSize,
      offset: pagination.offset,
      populate: postPopulate,
      orderBy: {
        publishedAt: 'DESC',
      },
    })

    return {
      data: await this.getPostsDtos(posts, authorId),
      meta: {
        offset: pagination.offset,
        pageSize: pagination.pageSize,
        itemCount: total,
        hasMore: pagination.offset + pagination.pageSize < total,
      },
    }
  }

  async create(data: CreatePostDto & { authorId: string }): Promise<Post> {
    const post = new Post()

    wrap(post).assign({
      title: data.title,
      content: data.content,
      author: data.authorId,
      medias: data.mediaIds || [],
      createdAt: new Date(),
      updatedAt: null,
      publishedAt: data.draft ? null : new Date(),
    }, { em: this.em })

    await this.em.persistAndFlush(post)

    // Add mentions notifications
    const content = post.content
    if (!data.draft && content) {
      await this.createMentionsNotifications(content, post.id)
    }

    if (!data.draft) {
      await this.notifyNewPost(post)
    }

    return post
  }

  async update(id: string, data: UpdatePostDto): Promise<Post> {
    const post = await this.em.findOne(Post, { id }, { populate: postPopulate })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const { mediaIds, draft, event, ...payload } = data
    const wasPublished = post.publishedAt !== null

    this.em.assign(post, {
      ...payload,
      updatedAt: new Date(),
      publishedAt: draft ? null : post.publishedAt ?? new Date(),
    })

    if (mediaIds?.length) {
      this.em.assign(post, { medias: mediaIds })
    }

    await this.em.flush()

    await this.syncLinkedEvent(post, event)

    // Add mentions notifications
    const content = post.content
    if (!draft && content) {
      await this.createMentionsNotifications(content, post.id)
    }

    if (!wasPublished && post.publishedAt !== null) {
      await this.notifyNewPost(post)
    }

    return post
  }

  async remove(id: string): Promise<void> {
    await this.em.transactional(async (em) => {
      const post = await em.findOne(Post, { id }, { populate: postPopulate })

      if (!post) {
        throw new NotFoundException('Post not found')
      }

      if (post.comments) {
        for (const comment of post.comments) {
          for (const reaction of comment.reactions) {
            em.remove(reaction)
          }
          em.remove(comment)
        }
      }

      if (post.reactions) {
        for (const reaction of post.reactions) {
          em.remove(reaction)
        }
      }

      if (post.medias) {
        for (const media of post.medias) {
          try {
            await this.mediaService.deleteFile(media.id)
          }
          catch (error) {
            this.logger.error(`Failed to delete media ${media.id} when deleting post ${post.id}`, error)
            Sentry.captureException(error)
          }
        }
      }

      // Remove notifications about the post
      const notifications = await this.notificationsService.getNotificationsByTargetId(post.id)
      for (const notification of notifications) {
        await this.notificationsService.remove(notification.id)
      }

      await em.removeAndFlush(post)
    })
  }

  async publish(id: string, event?: PublishPostDto['event']): Promise<PostDto> {
    const post = await this.em.findOne(Post, { id }, { populate: postPopulate })

    if (!post) {
      throw new NotFoundException('Post not found')
    }

    const wasPublished = post.publishedAt !== null
    post.publishedAt = new Date()

    await this.em.flush()

    if (event && !post.event && post.author) {
      await this.createLinkedEvent(post, event)
    }

    // Add mentions notifications
    const content = post.content
    if (content) {
      await this.createMentionsNotifications(content, post.id)
    }

    if (!wasPublished) {
      await this.notifyNewPost(post)
    }

    return this.getById(post.id, post.author?.id, post.author?.id)
  }

  private async createLinkedEvent(post: Post, event: NonNullable<PublishPostDto['event']>): Promise<void> {
    if (!post.author) {
      return
    }

    const title = post.title?.trim() || `${post.author.firstName} ${post.author.lastName}`

    await this.eventsService.create({
      title,
      startDate: event.startDate,
      endDate: event.endDate,
      allDay: false,
      type: EventType.EVENT,
      public: true,
      createdById: post.author.id,
      postId: post.id,
    })
  }

  private async syncLinkedEvent(post: Post, event: UpdatePostDto['event']): Promise<void> {
    if (event === undefined) {
      return
    }

    if (event === null) {
      if (post.event) {
        await this.em.removeAndFlush(post.event)
      }
      return
    }

    if (post.event) {
      this.em.assign(post.event, {
        startDate: event.startDate,
        endDate: event.endDate,
      })
      await this.em.flush()
      return
    }

    await this.createLinkedEvent(post, event)
  }

  private async getPostDto(
    post: Post,
    memberId?: string,
    overrides?: { commentCount: number, hasCommented: boolean },
  ): Promise<PostDto> {
    const commentDtos = overrides
      ? []
      : await Promise.all(
          post.comments.getItems().map(async (comment) => {
            const authorAvatarUrl = comment?.author?.avatar
              ? await this.mediaService.getAvatarUrl(comment.author.avatar)
              : undefined
            return commentToDto(comment, authorAvatarUrl, memberId)
          }),
        )

    const mediaDtos = await Promise.all(post.medias.getItems().map(media => this.mediaService.toDto(media)))

    const authorAvatarUrl = post?.author?.avatar ? await this.mediaService.getAvatarUrl(post.author.avatar) : undefined

    return postToDto(post, commentDtos, mediaDtos, memberId, authorAvatarUrl, overrides)
  }

  private async getPostsDtos(posts: Post[], memberId?: string): Promise<PostDto[]> {
    return Promise.all(posts.map(post => this.getPostDto(post, memberId)))
  }

  private async createMentionsNotifications(content: string, postId: string): Promise<void> {
    const mentions = content?.match(/\[(@[^\]]+)\]\([^)]+\)/g) ?? []
    const mentionIds = mentions.map(mention => mention.match(/\/members\/([^\]]+)\)/)?.[1]).filter(Boolean) as string[]

    for (const mentionId of mentionIds) {
      await this.notificationsService.create({
        type: NotificationType.MENTIONED_IN_POST,
        targetId: postId,
        memberId: mentionId,
      }, true)
    }
  }

  private getNewPostTemplate(post: Post): NewPostEmailOpts['template'] | null {
    if (post.content) {
      return post.title ? 'new-post-with-title' : 'new-post-without-title'
    }
    if (post.medias.length > 0) {
      return 'new-album'
    }
    return null
  }

  private async notifyNewPost(post: Post): Promise<void> {
    try {
      await this.em.populate(post, ['author', 'author.authUser', 'medias'])

      const template = this.getNewPostTemplate(post)
      if (!template) {
        this.logger.warn(`Post ${post.id} has neither content nor media; skipping new-post emails`)
        return
      }

      if (!post.author) {
        this.logger.warn(`Post ${post.id} has no author; skipping new-post emails`)
        return
      }

      const authorName = post.author.nickname || post.author.firstName
      const authorAuthUserId = post.author.authUser?.id

      const users = await this.em.find(
        User,
        authorAuthUserId ? { id: { $ne: authorAuthUserId } } : {},
        { fields: ['id', 'email', 'name', 'uiPreferences', 'emailPreferences'] },
      )

      const recipients = users.filter(user => user.emailPreferences.newContent)
      if (recipients.length === 0) {
        return
      }

      const url = `${config.clients.webApp.url}/posts/${post.id}`

      const opts: NewPostEmailOpts[] = recipients.map(user => ({
        template,
        variables: {
          url,
          author: authorName,
          title: post.title ?? undefined,
          content: post.content
            ? post.content.slice(0, 200) + (post.content.length > 200 ? '...' : '')
            : undefined,
        },
        recipient: {
          id: user.id,
          email: user.email,
          name: user.name,
          language: user.uiPreferences.language,
        },
      }))

      await this.emailService.sendEmails(opts)
    }
    catch (error) {
      this.logger.error(`Failed to send new-post emails for post ${post.id}`, error)
      Sentry.captureException(error)
    }
  }
}
