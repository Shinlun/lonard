import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { AssistantAccountLock } from './assistant-account-lock'
import { AssistantAction } from './assistant-action.entity'
import { AssistantActionService } from './assistant-action.service'
import { AssistantApiKey } from './assistant-api-key.entity'
import { AssistantApiKeyService } from './assistant-api-key.service'
import { AssistantChatService } from './assistant-chat.service'
import { AssistantClaudeClient } from './assistant-claude.client'
import { AssistantConversation, AssistantMessage } from './assistant-conversation.entity'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantUsage } from './assistant-usage.entity'
import { AssistantController } from './assistant.controller'
import { AssistantService } from './assistant.service'

@Module({
  imports: [MikroOrmModule.forFeature([AssistantUsage, AssistantConversation, AssistantMessage, AssistantAction, AssistantApiKey])],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantConversationService, AssistantActionService, AssistantChatService, AssistantClaudeClient, AssistantApiKeyService, AssistantAccountLock],
  exports: [AssistantService, AssistantConversationService],
})
export class AssistantModule {}
