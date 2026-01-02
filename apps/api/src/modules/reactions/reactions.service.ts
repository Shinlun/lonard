import { EntityManager } from '@mikro-orm/core'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CreateReactionDto, RemoveReactionDto } from './contracts/reactions.contract'
import { Reaction } from './entities/reactions.entity'

@Injectable()
export class ReactionsService {
  constructor(private readonly em: EntityManager) {}

  async create(data: CreateReactionDto & { memberId: string }) {
    const existingReaction = await this.em.findOne(Reaction, {
      member: data.memberId,
      post: data.postId,
      comment: data.commentId,
      type: data.type,
    })

    if (existingReaction) {
      throw new BadRequestException('Cannot react multiple times to the same post or comment')
    }

    const reaction = this.em.create(Reaction, {
      type: data.type,
      createdAt: new Date(),
      updatedAt: new Date(),
      post: data.postId,
      comment: data.commentId,
      member: data.memberId,
    })

    await this.em.persistAndFlush(reaction)

    return reaction
  }

  async remove(data: RemoveReactionDto & { memberId: string }) {
    const reaction = await this.em.findOne(Reaction, {
      member: data.memberId,
      post: data.postId,
      comment: data.commentId,
      type: data.type,
    })

    if (!reaction) {
      throw new NotFoundException('Reaction not found')
    }

    await this.em.removeAndFlush(reaction)
  }
}
