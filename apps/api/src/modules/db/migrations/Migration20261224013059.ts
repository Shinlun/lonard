import { Migration } from '@mikro-orm/migrations'

export class Migration20261224013059 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "assistant_api_key" ("id" uuid not null default gen_random_uuid(), "userId" uuid not null, "encryptedKey" text not null, "lastFour" varchar(4) not null, "createdAt" timestamptz not null, constraint "assistant_api_key_pkey" primary key ("id"));`)
    this.addSql(`alter table "assistant_api_key" add constraint "assistant_api_key_userId_unique" unique ("userId");`)

    this.addSql(`alter table "assistant_api_key" add constraint "assistant_api_key_userId_foreign" foreign key ("userId") references "auth_user" ("id") on update cascade on delete cascade;`)

    this.addSql(`alter table "assistant_usage" add column "keySource" text check ("keySource" in ('personal', 'common')) not null default 'common';`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "assistant_api_key" cascade;`)

    this.addSql(`alter table "assistant_usage" drop column "keySource";`)
  }
}
