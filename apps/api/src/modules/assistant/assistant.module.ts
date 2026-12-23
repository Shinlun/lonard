import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { AssistantConversation, AssistantMessage } from './assistant-conversation.entity'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantUsage } from './assistant-usage.entity'
import { AssistantController } from './assistant.controller'
import { AssistantService } from './assistant.service'

@Module({
  imports: [MikroOrmModule.forFeature([AssistantUsage, AssistantConversation, AssistantMessage])],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantConversationService],
  exports: [AssistantService, AssistantConversationService],
})
export class AssistantModule {}
