import { Migration } from '@mikro-orm/migrations';

export class Migration20260624124946 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "event" drop constraint "event_postId_foreign";`);
    this.addSql(`alter table "event" add constraint "event_postId_foreign" foreign key ("postId") references "post" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "event" drop constraint "event_postId_foreign";`);
    this.addSql(`alter table "event" add constraint "event_postId_foreign" foreign key ("postId") references "post" ("id") on update cascade on delete set null;`);
  }

}
