import { createOpenApiDocument, registerSchema } from '@lonestone/nzoth/server'
import { INestApplication } from '@nestjs/common'
import { DocumentBuilder } from '@nestjs/swagger'
import { assistantStreamEventSchema } from './modules/assistant/contracts/assistant.contract'
import { commentNotificationSchema, eventNotificationSchema, postNotificationSchema, reactionNotificationSchema } from './modules/notifications/contracts/notifications.contract'

export const API_PREFIX = '/api'

/**
 * Builds the OpenAPI document. Shared by the running API (docs endpoint) and
 * the offline export script, so both always describe the same contract. The
 * global prefix must be set on the app beforehand.
 */
export function buildOpenApiDocument(app: INestApplication) {
  const swaggerConfig = new DocumentBuilder()
    .setOpenAPIVersion('3.1.0')
    .setTitle('Lonestone API')
    .setDescription('The Lonestone API description')
    .setVersion('1.0')
    .addTag('@lonestone')
    .build()

  // Only sent over websockets, so no controller references these schemas
  registerSchema(postNotificationSchema)
  registerSchema(commentNotificationSchema)
  registerSchema(eventNotificationSchema)
  registerSchema(reactionNotificationSchema)
  // Streamed as server-sent events by POST /assistant/messages, which is not a typed route
  registerSchema(assistantStreamEventSchema)

  return createOpenApiDocument(app, swaggerConfig)
}
