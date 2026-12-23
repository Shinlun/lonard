import { TypedRoute } from '@lonestone/nzoth/server'
import { Controller, HttpCode, HttpStatus } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { Session } from '../auth/auth.decorator'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantService } from './assistant.service'
import { AssistantConversationDto, assistantConversationSchema, AssistantStatusDto, assistantStatusSchema } from './contracts/assistant.contract'

/** Every route works on the session user only: no route takes an account or conversation id. */
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistantService: AssistantService,
    private readonly conversationService: AssistantConversationService,
  ) {}

  /** Status of the assistant for the session user. Never returns amounts or which limit is reached. */
  @TypedRoute.Get('status', assistantStatusSchema)
  async getStatus(@Session() session: LoggedInBetterAuthSession): Promise<AssistantStatusDto> {
    return this.assistantService.getStatus(session.user.id)
  }

  /** The session user's conversation, displayable messages only. */
  @TypedRoute.Get('conversation', assistantConversationSchema)
  async getConversation(@Session() session: LoggedInBetterAuthSession): Promise<AssistantConversationDto> {
    return this.conversationService.getDisplayableConversation(session.user.id)
  }

  /** Deletes the session user's conversation, so that the next message starts a new one. */
  @TypedRoute.Delete('conversation')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteConversation(@Session() session: LoggedInBetterAuthSession): Promise<void> {
    await this.conversationService.deleteConversation(session.user.id)
  }
}
