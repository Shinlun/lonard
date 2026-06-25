import { MediaDto } from 'src/modules/media/contracts/media.contract'
import { ReactionType } from '../../reactions/entities/reactions.entity'
import { reactionToDto } from '../../reactions/mappers/reactions.mapper'
import { CommentDto } from '../contracts/comments.contract'
import { PostDto } from '../contracts/posts.contracts'
import { Post } from '../entities/posts.entity'

export interface PostToDtoOverrides {
  commentCount?: number
  hasCommented?: boolean
}

export function postToDto(
  post: Post,
  comments: CommentDto[],
  medias: MediaDto[],
  memberId?: string,
  authorAvatarUrl?: string,
  overrides?: PostToDtoOverrides,
): PostDto {
  const hasLiked = !!post.reactions.find(reaction => reaction.member.id === memberId && reaction.type === ReactionType.LIKE)
  const hasLoved = !!post.reactions.find(reaction => reaction.member.id === memberId && reaction.type === ReactionType.LOVE)
  const hasSmiled = !!post.reactions.find(reaction => reaction.member.id === memberId && reaction.type === ReactionType.SMILE)
  const hasFrowned = !!post.reactions.find(reaction => reaction.member.id === memberId && reaction.type === ReactionType.FROWN)
  const commentCount = overrides?.commentCount ?? post.comments.length
  const hasCommented = overrides?.hasCommented ?? comments.some(comment => comment.author?.id === memberId)

  return {
    id: post.id,
    title: post.title,
    content: post.content,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author
      ? {
          id: post.author.id,
          firstName: post.author.firstName,
          lastName: post.author.lastName,
          nickname: post.author.nickname,
          avatar: authorAvatarUrl,
        }
      : null,
    comments,
    medias,
    event: post.event
      ? {
          id: post.event.id,
          startDate: post.event.startDate,
          endDate: post.event.endDate,
        }
      : null,
    reactions: post.reactions.map(reactionToDto),
    stats: {
      likes: post.reactions.filter(reaction => reaction.type === ReactionType.LIKE).length,
      loves: post.reactions.filter(reaction => reaction.type === ReactionType.LOVE).length,
      smiles: post.reactions.filter(reaction => reaction.type === ReactionType.SMILE).length,
      frowns: post.reactions.filter(reaction => reaction.type === ReactionType.FROWN).length,
      comments: commentCount,
      hasLiked,
      hasLoved,
      hasSmiled,
      hasFrowned,
      hasCommented,
    },
  }
}
