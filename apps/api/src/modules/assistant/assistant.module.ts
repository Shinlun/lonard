import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { AssistantChatService } from './assistant-chat.service'
import { AssistantClaudeClient } from './assistant-claude.client'
import { AssistantConversation, AssistantMessage } from './assistant-conversation.entity'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantUsage } from './assistant-usage.entity'
import { AssistantController } from './assistant.controller'
import { AssistantService } from './assistant.service'

@Module({
  imports: [MikroOrmModule.forFeature([AssistantUsage, AssistantConversation, AssistantMessage])],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantConversationService, AssistantChatService, AssistantClaudeClient],
  exports: [AssistantService, AssistantConversationService],
})
export class AssistantModule {}
