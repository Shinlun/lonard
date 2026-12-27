import { readFile } from 'node:fs/promises'
import { MikroORM } from '@mikro-orm/core'
import { ForbiddenException, Injectable, Logger } from '@nestjs/common'
import { config } from '../../config/env.config'
import { getDemoPhotos } from '../../seeders/demo-fixtures'
import { DemoSeeder } from '../../seeders/demo.seeder'
import { MediaService } from '../media/media.service'
import { DemoLanguage, RestoreDemoResponseDto } from './contracts/demo.contract'
import { DEMO_MARKER_TABLE } from './demo.constants'

// Each photo makes three uploads: the original and its two variants.
const PHOTO_UPLOAD_BATCH_SIZE = 5

@Injectable()
export class DemoService {
  private readonly logger = new Logger(DemoService.name)

  constructor(
    private readonly orm: MikroORM,
    private readonly mediaService: MediaService,
  ) {}

  /**
   * Wipes the database and reloads the frozen demo dataset, with its texts in the
   * given language. Only allowed in the demo environment. Nothing is removed from
   * the object storage: the post photos are uploaded when they are missing, and the
   * avatars must already be in the bucket.
   */
  async restore(language: DemoLanguage): Promise<RestoreDemoResponseDto> {
    // Two independent guards must both pass. The env check is cheap but
    // spoofable by misconfiguration; the database marker is the real guarantee.
    if (config.env !== 'demo') {
      throw new ForbiddenException('Demo restore is only available in the demo environment')
    }
    await this.assertDatabaseIsMarkedAsDemo()

    // Checked before anything is deleted: there is no default password
    const { sharedPassword } = config.demo
    if (!sharedPassword) {
      throw new ForbiddenException('Demo restore requires DEMO_SHARED_PASSWORD to be set')
    }

    // Before anything is deleted: if the storage fails, the current data stays
    await this.uploadMissingPhotos()

    this.logger.warn('Restoring demo environment: truncating all tables and reseeding')
    await this.orm.getSchemaGenerator().clearDatabase()
    await new DemoSeeder(sharedPassword, language).run(this.orm.em.fork())
    this.logger.log('Demo environment restored')

    return { success: true, message: 'Demo environment restored to its frozen dataset' }
  }

  private async uploadMissingPhotos(): Promise<void> {
    const photos = getDemoPhotos()
    for (let index = 0; index < photos.length; index += PHOTO_UPLOAD_BATCH_SIZE) {
      await Promise.all(photos.slice(index, index + PHOTO_UPLOAD_BATCH_SIZE).map(async ({ media, path }) =>
        this.mediaService.uploadImageIfMissing(await readFile(path), media.fileName, media.bucketName, 'image/jpeg'),
      ))
    }
  }

  /**
   * Refuses the restore unless the connected database physically contains the
   * demo sentinel row (created deliberately in the demo DB, see README). A
   * production database has no such table/row, so it can never be wiped here —
   * even if `NODE_ENV=demo` were set by mistake. The sentinel lives in an
   * unmanaged table, so it survives `clearDatabase()`.
   */
  private async assertDatabaseIsMarkedAsDemo(): Promise<void> {
    const connection = this.orm.em.getConnection()
    try {
      const rows = await connection.execute<unknown[]>(
        `SELECT 1 FROM ${DEMO_MARKER_TABLE} LIMIT 1`,
      )
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new ForbiddenException('This database is not marked as a demo environment')
      }
    }
    catch (error) {
      if (error instanceof ForbiddenException) {
        throw error
      }
      // Missing table (undefined_table) or any other access issue: treat the
      // database as non-demo and refuse rather than risk a destructive wipe.
      throw new ForbiddenException('This database is not marked as a demo environment')
    }
  }
}
