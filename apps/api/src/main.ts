import { ZodSerializationExceptionFilter, ZodValidationExceptionFilter } from '@lonestone/nzoth/server'
import { MikroORM } from '@mikro-orm/core'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { apiReference } from '@scalar/nestjs-api-reference'
import * as Sentry from '@sentry/node'
import * as express from 'express'
import { Logger, LoggerErrorInterceptor } from 'nestjs-pino'
import { AppModule } from './app.module'
import { config } from './config/env.config'
import { API_PREFIX, buildOpenApiDocument } from './openapi'
import { ensureInitialAdmin } from './seeders/ensure-initial-admin'
import { scrubAnthropicKeys } from './sentry-scrub'
import { SentryExceptionFilter } from './sentry.filter'

async function bootstrap() {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.GIT_SHA,
    tracesSampleRate: 0.05, // 5% of transactions — adjust to your needs
    // The personal Anthropic keys of the accounts must never reach Sentry
    beforeSend: event => scrubAnthropicKeys(event),
    beforeSendTransaction: event => scrubAnthropicKeys(event),
    beforeBreadcrumb: breadcrumb => scrubAnthropicKeys(breadcrumb),
  })

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  })

  // Use Pino logger
  app.useLogger(app.get(Logger))

  // Adding error details to the logs
  // https://github.com/iamolegga/nestjs-pino?tab=readme-ov-file#expose-stack-trace-and-error-class-in-err-property
  app.useGlobalInterceptors(new LoggerErrorInterceptor())

  // Registering custom exception filter for the Nzoth package
  // and Sentry
  app.useGlobalFilters(
    new ZodValidationExceptionFilter(),
    new ZodSerializationExceptionFilter(),
    new SentryExceptionFilter(),
  )

  app.use(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      // If is routes of better auth, next
      if (req.originalUrl.startsWith(`${API_PREFIX}/auth`)) {
        return next()
      }
      // If is stripe webhook, we need the raw body
      if (req.originalUrl.startsWith(`${API_PREFIX}/stripe/webhook`)) {
        return express.raw({ type: 'application/json' })(req, res, next)
      }
      // Else, apply the express json middleware
      express.json()(req, res, next)
    },
  )

  app.enableCors({
    origin: config.betterAuth.trustedOrigins,
    credentials: true,
  })

  app.setGlobalPrefix(API_PREFIX)

  if (config.env === 'development') {
    const document = buildOpenApiDocument(app)

    app.use(
      `${API_PREFIX}/docs.json`,
      (_: express.Request, res: express.Response) => {
        res.json(document)
      },
    )

    app.use(
      `${API_PREFIX}/docs`,
      apiReference({
        url: `${API_PREFIX}/docs.json`,
      }),
    )
  }

  await ensureInitialAdmin(app.get(MikroORM).em.fork())

  app.enableShutdownHooks()
  await app.listen(config.apiPort)
}

// Errors that escape the request pipeline (cron jobs, websocket handlers,
// fire-and-forget promises) never reach the global exception filter, so we
// report them here as a last-resort safety net.
process.on('unhandledRejection', (reason) => {
  Sentry.captureException(reason)
})

process.on('uncaughtException', (error) => {
  Sentry.captureException(error)
})

bootstrap().catch(async (error) => {
  // Rethrowing would end in the handler above, which keeps the process alive:
  // the API would look started without answering, and nothing would restart it
  console.error('The API could not start', error)
  Sentry.captureException(error)
  // The process may exit before Sentry's background transport flushes, so
  // wait for delivery first.
  await Sentry.flush(2000)
  process.exit(1)
})
