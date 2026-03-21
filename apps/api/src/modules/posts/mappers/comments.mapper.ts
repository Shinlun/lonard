import { ReactionType } from '../../reactions/entities/reactions.entity'
import { reactionToDto } from '../../reactions/mappers/reactions.mapper'
import { CommentDto } from '../contracts/comments.contract'
import { Comment } from '../entities/comments.entity'

export function commentToDto(comment: Comment, authorAvatarUrl?: string, memberId?: string): CommentDto {
  const reactions = comment.reactions.getItems()
  const likes = reactions.filter(r => r.type === ReactionType.LIKE).length
  const loves = reactions.filter(r => r.type === ReactionType.LOVE).length
  const smiles = reactions.filter(r => r.type === ReactionType.SMILE).length
  const frowns = reactions.filter(r => r.type === ReactionType.FROWN).length
  const hasLiked = !!memberId && reactions.some(r => r.member.id === memberId && r.type === ReactionType.LIKE)
  const hasLoved = !!memberId && reactions.some(r => r.member.id === memberId && r.type === ReactionType.LOVE)
  const hasSmiled = !!memberId && reactions.some(r => r.member.id === memberId && r.type === ReactionType.SMILE)
  const hasFrowned = !!memberId && reactions.some(r => r.member.id === memberId && r.type === ReactionType.FROWN)

  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    author: comment.author
      ? {
          id: comment.author.id,
          firstName: comment.author.firstName,
          lastName: comment.author.lastName,
          nickname: comment.author.nickname,
          avatar: authorAvatarUrl,
        }
      : null,
    reactions: reactions.map(reactionToDto),
    stats: {
      likes,
      loves,
      smiles,
      frowns,
      hasLiked,
      hasLoved,
      hasSmiled,
      hasFrowned,
    },
  }
}
