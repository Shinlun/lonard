import type { Request, Response } from 'express'
import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common'
import { ApiProduces, ApiResponse } from '@nestjs/swagger'
import * as Sentry from '@sentry/node'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { z } from 'zod'
import { Session } from '../auth/auth.decorator'
import { AssistantActionService } from './assistant-action.service'
import { AssistantApiKeyService } from './assistant-api-key.service'
import { AnswerOptions, AssistantChatService } from './assistant-chat.service'
import { AssistantConversationService } from './assistant-conversation.service'
import { AssistantService } from './assistant.service'
import { AssistantActionDto, assistantActionSchema, AssistantConversationDto, assistantConversationSchema, AssistantErrorCode, AssistantStatusDto, assistantStatusSchema, AssistantStreamEvent, SendAssistantMessageDto, sendAssistantMessageSchema, SetAssistantApiKeyDto, setAssistantApiKeySchema } from './contracts/assistant.contract'

/** Every route works on the session user only: no route takes an account or conversation id. */
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistantService: AssistantService,
    private readonly conversationService: AssistantConversationService,
    private readonly chatService: AssistantChatService,
    private readonly actionService: AssistantActionService,
    private readonly apiKeyService: AssistantApiKeyService,
  ) {}

  /** Status of the assistant for the session user. Never returns amounts or which limit is reached. */
  @TypedRoute.Get('status', assistantStatusSchema)
  async getStatus(@Session() session: LoggedInBetterAuthSession): Promise<AssistantStatusDto> {
    return this.assistantService.getStatus(session.user.id)
  }

  /**
   * Adds or replaces the session user's personal Claude Console key, checked with Anthropic, and
   * returns the new status. The conversation is deleted. The key is never returned, only its last
   * four characters in the status. 400 `ASSISTANT_API_KEY_INVALID_FORMAT`,
   * `ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN` or `ASSISTANT_API_KEY_INVALID` (refused by Anthropic),
   * 403 `ASSISTANT_UNAVAILABLE` or `ASSISTANT_PERSONAL_KEY_UNAVAILABLE` (no encryption secret),
   * 409 `ASSISTANT_BUSY`, 502 `ASSISTANT_API_KEY_CHECK_FAILED` (Anthropic could not be reached).
   */
  @TypedRoute.Put('api-key', assistantStatusSchema)
  async setApiKey(
    @Session() session: LoggedInBetterAuthSession,
    @TypedBody(setAssistantApiKeySchema) body: SetAssistantApiKeyDto,
  ): Promise<AssistantStatusDto> {
    await this.apiKeyService.setKey(session.user.id, body.apiKey)
    return this.assistantService.getStatus(session.user.id)
  }

  /**
   * Deletes the session user's personal key, and with it the conversation. The common key and the
   * period's usage apply again. 409 `ASSISTANT_BUSY` while an answer is running.
   */
  @TypedRoute.Delete('api-key')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteApiKey(@Session() session: LoggedInBetterAuthSession): Promise<void> {
    await this.apiKeyService.deleteKey(session.user.id)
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
   * 403 when the assistant is unavailable (disabled, or no key), 409 when an answer is already running.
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
    await streamAnswer(request, response, options => this.chatService.answer({ ...options, userId: session.user.id, text: body.text }))
  }

  /**
   * Confirms a pending action of the session user and runs it with this request's session, then
   * streams server-sent events (AssistantStreamEventSchema): an `action` event with its final
   * state, then the assistant's answer. Before the stream starts: 404 when the action is not the
   * user's, 409 `ASSISTANT_ACTION_EXPIRED`, `ASSISTANT_ACTION_NOT_PENDING` or `ASSISTANT_BUSY`.
   * Works even when a limit is reached: the result is then sent without a written answer.
   */
  @Post('actions/:id/confirm')
  @ApiProduces('text/event-stream')
  @ApiResponse({ status: 200, description: 'Server-sent events, each `data` is an AssistantStreamEventSchema', content: { 'text/event-stream': { schema: { type: 'string' } } } })
  async confirmAction(
    @Session() session: LoggedInBetterAuthSession,
    @TypedParam('id', z.uuid()) id: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await streamAnswer(request, response, options => this.chatService.confirm({ ...options, userId: session.user.id, actionId: id }))
  }

  /** Cancels a pending action of the session user. 404 when it is not the user's, 409 when it is no longer pending. */
  @TypedRoute.Post('actions/:id/cancel', assistantActionSchema)
  @HttpCode(HttpStatus.OK)
  async cancelAction(
    @Session() session: LoggedInBetterAuthSession,
    @TypedParam('id', z.uuid()) id: string,
  ): Promise<AssistantActionDto> {
    return this.actionService.cancel(session.user.id, id)
  }
}

/**
 * Runs an answer as server-sent events. Errors thrown before `onStart` are HTTP responses; after
 * it, an `error` event. If the client disconnects, `signal` is aborted.
 */
async function streamAnswer(
  request: Request,
  response: Response,
  run: (options: Pick<AnswerOptions, 'session' | 'onStart' | 'emit' | 'signal'>) => Promise<void>,
): Promise<void> {
  const abort = new AbortController()
  response.on('close', () => abort.abort())

  const emit = (event: AssistantStreamEvent) => {
    if (!response.writableEnded) {
      response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    }
  }

  try {
    await run({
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
