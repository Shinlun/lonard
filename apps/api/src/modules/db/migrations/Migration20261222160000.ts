import { Migration } from '@mikro-orm/migrations'

export class Migration20261222160000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "auth_user" add column "completed_tours" jsonb not null default '{}';`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "auth_user" drop column "completed_tours";`)
  }
}
