import { ReactionDto } from '../contracts/reactions.contract'
import { Reaction } from '../entities/reactions.entity'

export function reactionToDto(reaction: Reaction): ReactionDto {
  return {
    id: reaction.id,
    type: reaction.type,
    createdAt: reaction.createdAt,
    updatedAt: reaction.updatedAt,
    member: {
      id: reaction.member.id,
      firstName: reaction.member.firstName,
      lastName: reaction.member.lastName,
      nickname: reaction.member.nickname,
    },
    commentId: reaction.comment?.id,
    postId: reaction.post?.id,
  }
}
