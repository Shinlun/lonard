import { CreateRequestContext, MikroORM } from '@mikro-orm/core'
import { EntityManager } from '@mikro-orm/postgresql'
import { Injectable, Logger } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import * as Sentry from '@sentry/node'
import { subDays } from 'date-fns'
import { AssistantContentBlock, AssistantConversation, AssistantMessage, AssistantMessageRole } from './assistant-conversation.entity'
import { ASSISTANT_NOTE_PREFIX } from './assistant-prompt'
import { AssistantConversationDto } from './contracts/assistant.contract'

/** A conversation is deleted this many days after its last message. */
export const CONVERSATION_EXPIRY_DAYS = 30

export interface AssistantMessageInput {
  role: AssistantMessageRole
  content: AssistantContentBlock[]
}

/**
 * Stores the conversation of each account. Every method takes the session user's id:
 * there is no way to reach a conversation by its own id.
 */
@Injectable()
export class AssistantConversationService {
  private readonly logger = new Logger(AssistantConversationService.name)

  constructor(
    private readonly em: EntityManager,
    // `orm` is required (by name) by @CreateRequestContext to fork the EM for the cron handler.
    private readonly orm: MikroORM,
  ) {}

  /** Appends messages to the account's conversation, creating it if needed. Content is stored unchanged. */
  async appendMessages(userId: string, messages: AssistantMessageInput[], now = new Date()): Promise<void> {
    if (messages.length === 0) {
      return
    }

    await this.em.transactional(async (em) => {
      let conversation = await em.findOne(AssistantConversation, { user: userId })
      if (!conversation) {
        conversation = em.create(AssistantConversation, { user: userId, createdAt: now, lastMessageAt: now })
      }
      const nextPosition = conversation.id ? await em.count(AssistantMessage, { conversation }) : 0

      messages.forEach(({ role, content }, index) => {
        em.create(AssistantMessage, { conversation, role, content, position: nextPosition + index, createdAt: now })
      })
      conversation.lastMessageAt = now
    })
  }

  /** The complete history, in order, to send back to the model unchanged. */
  async getHistory(userId: string): Promise<AssistantMessageInput[]> {
    const messages = await this.em.find(
      AssistantMessage,
      { conversation: { user: userId } },
      { orderBy: { position: 'asc' }, fields: ['role', 'content'] },
    )
    return messages.map(({ role, content }) => ({ role, content }))
  }

  /** What the user sees: text only, without tool calls, tool results, thinking or summaries. */
  async getDisplayableConversation(userId: string): Promise<AssistantConversationDto> {
    const messages = await this.em.find(
      AssistantMessage,
      { conversation: { user: userId } },
      { orderBy: { position: 'asc' } },
    )
    return { messages: toDisplayableMessages(messages) }
  }

  /** Deletes the account's conversation. Usage rows are not related to it and stay. */
  async deleteConversation(userId: string): Promise<void> {
    await this.em.nativeDelete(AssistantConversation, { user: userId })
  }

  /** Deletes the conversations whose last message is older than 30 days. Returns how many. */
  async deleteExpiredConversations(now = new Date()): Promise<number> {
    return this.em.nativeDelete(AssistantConversation, { lastMessageAt: { $lt: subDays(now, CONVERSATION_EXPIRY_DAYS) } })
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'assistantConversationExpiry' })
  @CreateRequestContext()
  async expireConversations(): Promise<void> {
    // Cron handlers run outside the request pipeline: report failures to Sentry, never the content.
    try {
      const count = await this.deleteExpiredConversations()
      this.logger.log(`Deleted ${count} expired assistant conversations`)
    }
    catch (error) {
      this.logger.error('Scheduled task "assistantConversationExpiry" failed', error)
      Sentry.withScope((scope) => {
        scope.setTag('cron', 'assistantConversationExpiry')
        Sentry.captureException(error)
      })
    }
  }
}

/**
 * Keeps the text blocks of each message and drops the messages left without text. A user
 * message shows only its first text block, what the user typed: the next ones are added for the
 * model (action outcomes, today's date). A user message sent by Lonard after a confirmation
 * starts with such a note: it is not shown.
 */
export function toDisplayableMessages(messages: Pick<AssistantMessage, 'id' | 'role' | 'content' | 'createdAt'>[]): AssistantConversationDto['messages'] {
  return messages.flatMap(({ id, role, content, createdAt }) => {
    const textBlocks = content.filter(block => block.type === 'text' && typeof block.text === 'string')
    const isNote = role === AssistantMessageRole.USER && typeof textBlocks[0]?.text === 'string' && textBlocks[0].text.startsWith(ASSISTANT_NOTE_PREFIX)
    const text = (role === AssistantMessageRole.USER ? textBlocks.slice(0, isNote ? 0 : 1) : textBlocks)
      .map(block => block.text as string)
      .join('')
      .trim()
    return text ? [{ id, role, text, createdAt }] : []
  })
}
