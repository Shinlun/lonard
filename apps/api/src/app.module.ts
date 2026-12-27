import { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { Module } from '@nestjs/common'
import { ConfigModule as NestConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ScheduleModule } from '@nestjs/schedule'
import { I18nModule } from 'nestjs-i18n'
import { LoggerModule } from 'nestjs-pino'
import { AppController } from './app.controller'
import { AssistantModule } from './modules/assistant/assistant.module'
import { AuthGuard } from './modules/auth/auth.guard'
import { AuthModule } from './modules/auth/auth.module'
import { DbModule } from './modules/db/db.module'
import { DemoModule } from './modules/demo/demo.module'
import { EmailModule } from './modules/email/email.module'
import { EventsModule } from './modules/events/events.module'
import { MediaModule } from './modules/media/media.module'
import { MembersModule } from './modules/members/members.module'
import { NotificationsModule } from './modules/notifications/notifications.module'
import { PostsModule } from './modules/posts/posts.module'
import { ReactionsModule } from './modules/reactions/reactions.module'
import { RelationsModule } from './modules/relations/relations.module'
import { ScheduledEmailsModule } from './modules/scheduled-emails/scheduled-emails.module'
import { UsersModule } from './modules/users/users.module'
// Interface étendue pour les requêtes Express
interface ExpressRequest extends IncomingMessage {
  originalUrl?: string
}

// Interface étendue pour les réponses Express
interface ExpressResponse extends ServerResponse<IncomingMessage> {
  responseTime?: number
}

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            levelFirst: true,
            translateTime: 'yyyy-mm-dd HH:MM:ss',
            singleLine: true,
            messageFormat: false,
            ignore: 'pid,hostname,req,res,context,responseTime',
          },
        },
        autoLogging: true,
        serializers: {
          req: () => {
            return undefined // Don't log request details
          },
          res: () => {
            return undefined // Don't log response details
          },
        },
        // Filter out OpenAPI generator spam
        customReceivedMessage: (req: ExpressRequest) => {
          const url = req.originalUrl || req.url || ''
          // Skip logging for OpenAPI docs requests
          if (url.includes('/docs-json') || url.includes('/docs')) {
            return '' // Return false to skip logging this request
          }
          return `request received: ${req.method} ${url}`
        },
        customLogLevel: (req: ExpressRequest, res: ExpressResponse, error?: Error) => {
          if (res.statusCode >= 500 || error) {
            return 'error'
          }
          else if (res.statusCode >= 400) {
            return 'warn'
          }
          return 'info'
        },
        customSuccessMessage: (req: ExpressRequest, res: ExpressResponse) => {
          const originalUrl = req.originalUrl || req.url || ''
          // Skip logging for OpenAPI docs requests
          if (originalUrl.includes('/docs-json') || originalUrl.includes('/docs')) {
            return '' // Return false to skip logging this response
          }
          const method = req.method || ''
          const statusCode = res.statusCode
          const responseTime = res.responseTime || 0
          return `${method} ${originalUrl} ${statusCode} - ${responseTime}ms`
        },
        customErrorMessage: (req: ExpressRequest, res: ExpressResponse) => {
          const originalUrl = req.originalUrl || req.url || ''
          // Skip logging for OpenAPI docs requests
          if (originalUrl.includes('/docs-json') || originalUrl.includes('/docs')) {
            return '' // Return false to skip logging this response
          }
          const method = req.method || ''
          const statusCode = res.statusCode
          const responseTime = res.responseTime || 0
          return `${method} ${originalUrl} ${statusCode} - ${responseTime}ms`
        },
      },
    }),

    I18nModule.forRoot({
      fallbackLanguage: 'fr',
      loaderOptions: {
        path: path.join(__dirname, '/i18n/'),
        watch: true,
      },
    }),

    ScheduleModule.forRoot(),

    DbModule,
    AuthModule,
    EmailModule,
    NestConfigModule,

    // Entities modules
    PostsModule,
    MembersModule,
    UsersModule,
    MediaModule,
    RelationsModule,
    ReactionsModule,
    EventsModule,
    NotificationsModule,
    ScheduledEmailsModule,
    AssistantModule,
    DemoModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule {}
