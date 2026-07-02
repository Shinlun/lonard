import { createOpenApiDocument, registerSchema, ZodSerializationExceptionFilter, ZodValidationExceptionFilter } from '@lonestone/nzoth/server'
import { MikroORM } from '@mikro-orm/core'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder } from '@nestjs/swagger'
import { apiReference } from '@scalar/nestjs-api-reference'
import * as Sentry from '@sentry/node'
import * as express from 'express'
import { Logger, LoggerErrorInterceptor } from 'nestjs-pino'
import { AppModule } from './app.module'
import { config } from './config/env.config'
import { User } from './modules/auth/auth.entity'
import { commentNotificationSchema, eventNotificationSchema, postNotificationSchema, reactionNotificationSchema } from './modules/notifications/contracts/notifications.contract'
import { InitialSeeder } from './seeders/initial.seeder'
import { SentryExceptionFilter } from './sentry.filter'

const PREFIX = '/api'

async function bootstrap() {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    release: process.env.GIT_SHA,
    tracesSampleRate: 0.05, // 5% of transactions — adjust to your needs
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
      if (req.originalUrl.startsWith(`${PREFIX}/auth`)) {
        return next()
      }
      // If is stripe webhook, we need the raw body
      if (req.originalUrl.startsWith(`${PREFIX}/stripe/webhook`)) {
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

  app.setGlobalPrefix(PREFIX)

  if (config.env === 'development') {
    const swaggerConfig = new DocumentBuilder()
      .setOpenAPIVersion('3.1.0')
      .setTitle('Lonestone API')
      .setDescription('The Lonestone API description')
      .setVersion('1.0')
      .addTag('@lonestone')
      .build()

    registerSchema(postNotificationSchema)
    registerSchema(commentNotificationSchema)
    registerSchema(eventNotificationSchema)
    registerSchema(reactionNotificationSchema)

    const document = createOpenApiDocument(app, swaggerConfig)

    app.use(
      `${PREFIX}/docs.json`,
      (_: express.Request, res: express.Response) => {
        res.json(document)
      },
    )

    app.use(
      `${PREFIX}/docs`,
      apiReference({
        url: `${PREFIX}/docs.json`,
      }),
    )
  }

  // Initial seeding
  const orm = app.get(MikroORM)
  const em = orm.em.fork()

  const adminExist = await em.findOne(User, { email: 'ronanlet@gmail.com' })

  if (!adminExist) {
    await new InitialSeeder().run(em)
  }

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
  Sentry.captureException(error)
  // The process may exit before Sentry's background transport flushes, so
  // wait for delivery before bubbling the failure up.
  await Sentry.flush(2000)
  throw error
})
