import { Migration } from '@mikro-orm/migrations';

export class Migration20260515090200 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "auth_user" add column "transactional_emails" boolean not null default true;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "auth_user" drop column "transactional_emails";`);
  }

}
