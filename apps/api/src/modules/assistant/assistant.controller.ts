import { TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { Session } from '../auth/auth.decorator'
import { AssistantService } from './assistant.service'
import { AssistantStatusDto, assistantStatusSchema } from './contracts/assistant.contract'

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  /** Status of the assistant for the session user. Never returns amounts or which limit is reached. */
  @TypedRoute.Get('status', assistantStatusSchema)
  async getStatus(@Session() session: LoggedInBetterAuthSession): Promise<AssistantStatusDto> {
    return this.assistantService.getStatus(session.user.id)
  }
}
