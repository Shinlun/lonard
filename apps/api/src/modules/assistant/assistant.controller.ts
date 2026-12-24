import type { Request, Response } from 'express'
import { TypedBody, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common'
import { ApiProduces, ApiResponse } from '@nestjs/swagger'
import * as Sentry from '@sentry/node'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { Session } from '../auth/auth.decorator'
import { AssistantChatService } from './assistant-chat.service'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantService } from './assistant.service'
import { AssistantConversationDto, assistantConversationSchema, AssistantErrorCode, AssistantStatusDto, assistantStatusSchema, AssistantStreamEvent, SendAssistantMessageDto, sendAssistantMessageSchema } from './contracts/assistant.contract'

/** Every route works on the session user only: no route takes an account or conversation id. */
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistantService: AssistantService,
    private readonly conversationService: AssistantConversationService,
    private readonly chatService: AssistantChatService,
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

  /**
   * Sends a message of the session user and streams the answer as server-sent events
   * (AssistantStreamEventSchema). Before the stream starts: 429 when a limit is reached,
   * 403 when the assistant is disabled or in demo, 409 when an answer is already running.
   */
  @Post('messages')
  @ApiProduces('text/event-stream')
  @ApiResponse({ status: 200, description: 'Server-sent events, each `data` is an AssistantStreamEventSchema', content: { 'text/event-stream': { schema: { type: 'string' } } } })
  async sendMessage(
    @Session() session: LoggedInBetterAuthSession,
    @TypedBody(sendAssistantMessageSchema) body: SendAssistantMessageDto,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const abort = new AbortController()
    response.on('close', () => abort.abort())

    const emit = (event: AssistantStreamEvent) => {
      if (!response.writableEnded) {
        response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
      }
    }

    try {
      await this.chatService.answer({
        userId: session.user.id,
        text: body.text,
        session: { cookie: request.headers.cookie },
        onStart: () => {
          response.status(HttpStatus.OK)
          response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
          response.setHeader('Cache-Control', 'no-cache, no-transform')
          response.setHeader('X-Accel-Buffering', 'no')
          response.flushHeaders()
        },
        emit,
        signal: abort.signal,
      })
    }
    catch (error) {
      // Before the stream started, the error is an HTTP response handled by the exception filters
      if (!response.headersSent) {
        throw error
      }
      Sentry.captureException(error)
      emit({ type: 'error', code: AssistantErrorCode.UNKNOWN })
    }
    response.end()
  }
}
