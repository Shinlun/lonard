import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { API_PREFIX, buildOpenApiDocument } from '../openapi'

/**
 * Writes the OpenAPI document to a file. Preview mode scans modules and
 * controllers without instantiating providers, so no database or storage is
 * needed.
 */
async function exportOpenApi(outputPath: string) {
  const app = await NestFactory.create(AppModule, {
    preview: true,
    abortOnError: false,
    logger: ['error'],
  })
  app.setGlobalPrefix(API_PREFIX)

  await writeFile(resolve(outputPath), JSON.stringify(buildOpenApiDocument(app), null, 2))
}

const outputPath = process.argv[2]

if (!outputPath) {
  console.error('Usage: export-openapi.ts <output-path>')
  process.exit(1)
}

exportOpenApi(outputPath)
  // The i18n file watcher keeps the process alive, so exit explicitly
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
