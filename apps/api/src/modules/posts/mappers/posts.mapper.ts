import { MediaDto } from 'src/modules/media/contracts/media.contract'
import { CommentDto } from '../contracts/comments.contract'
import { PostDto } from '../contracts/posts.contracts'
import { Post } from '../entities/posts.entity'
import { reactionToDto } from './reactions.mapper'

export function postToDto(
  post: Post,
  comments: CommentDto[],
  medias: MediaDto[],
  authorAvatarUrl?: string,
): PostDto {
  return {
    id: post.id,
    title: post.title,
    content: post.content,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: {
      id: post.author.id,
      firstName: post.author.firstName,
      lastName: post.author.lastName,
      nickname: post.author.nickname,
      avatar: authorAvatarUrl,
    },
    comments,
    medias,
    reactions: post.reactions.map(reactionToDto),
  }
}
