import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { ReactionAuthor } from '../auth/auth.decorator'
import { CreateReactionDto, createReactionSchema, ReactionDto, reactionSchema, RemoveReactionDto, removeReactionSchema } from './contracts/reactions.contract'
import { reactionToDto } from './mappers/reactions.mapper'
import { ReactionsService } from './reactions.service'

@Controller('reactions')
export class ReactionsController {
  constructor(private readonly reactionsService: ReactionsService) {}

  @TypedRoute.Post('', reactionSchema)
  async create(
    @TypedBody(createReactionSchema) createReactionDto: CreateReactionDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<ReactionDto> {
    const reaction = await this.reactionsService.create({
      ...createReactionDto,
      memberId: session.user.member!.id,
    })

    return reactionToDto(reaction)
  }

  @TypedRoute.Delete()
  async remove(@TypedBody(removeReactionSchema) removeReactionDto: RemoveReactionDto, @Session() session: LoggedInBetterAuthSession): Promise<void> {
    await this.reactionsService.remove({
      ...removeReactionDto,
      memberId: session.user.member!.id,
    })
  }
}
