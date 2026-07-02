import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common'

import * as Sentry from '@sentry/node'

// Client errors (validation, auth, not found, ...) are expected and would
// otherwise flood Sentry with noise, so only server-side failures are reported.
function shouldReport(exception: unknown): boolean {
  if (exception instanceof HttpException) {
    return exception.getStatus() >= 500
  }
  return true
}

@Catch()
export class SentryExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, _host: ArgumentsHost) {
    if (shouldReport(exception)) {
      Sentry.captureException(exception)
    }

    throw exception
  }
}
