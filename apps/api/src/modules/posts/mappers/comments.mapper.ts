import { CommentDto } from '../contracts/comments.contract'
import { Comment } from '../entities/comments.entity'
import { reactionToDto } from '../../reactions/mappers/reactions.mapper'

export function commentToDto(comment: Comment, authorAvatarUrl?: string): CommentDto {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    author: {
      id: comment.author.id,
      firstName: comment.author.firstName,
      lastName: comment.author.lastName,
      nickname: comment.author.nickname,
      avatar: authorAvatarUrl,
    },
    reactions: comment.reactions.map(reactionToDto),
  }
}
