import { MikroORM } from '@mikro-orm/core'
import { ForbiddenException, Injectable, Logger } from '@nestjs/common'
import { config } from '../../config/env.config'
import { DemoSeeder } from '../../seeders/demo.seeder'
import { RestoreDemoResponseDto } from './contracts/demo.contract'
import { DEMO_MARKER_TABLE } from './demo.constants'

@Injectable()
export class DemoService {
  private readonly logger = new Logger(DemoService.name)

  constructor(private readonly orm: MikroORM) {}

  /**
   * Wipes the database and reloads the frozen demo dataset. Only allowed in the
   * demo environment; object storage (media files) is left untouched, so the
   * reseeded media rows keep pointing at the existing bucket objects.
   */
  async restore(): Promise<RestoreDemoResponseDto> {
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

    this.logger.warn('Restoring demo environment: truncating all tables and reseeding')
    await this.orm.getSchemaGenerator().clearDatabase()
    await new DemoSeeder(sharedPassword).run(this.orm.em.fork())
    this.logger.log('Demo environment restored')

    return { success: true, message: 'Demo environment restored to its frozen dataset' }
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
