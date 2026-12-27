import { Migration } from '@mikro-orm/migrations'

export class Migration20261223232455 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "assistant_usage" ("id" uuid not null default gen_random_uuid(), "userId" uuid not null, "createdAt" timestamptz not null, "model" varchar(255) not null, "inputTokens" int not null, "outputTokens" int not null, "cacheCreationInputTokens" int not null, "cacheReadInputTokens" int not null, "costUsd" double precision not null, constraint "assistant_usage_pkey" primary key ("id"));`)
    this.addSql(`create index "assistant_usage_createdAt_index" on "assistant_usage" ("createdAt");`)
    this.addSql(`create index "assistant_usage_userId_createdAt_index" on "assistant_usage" ("userId", "createdAt");`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "assistant_usage" cascade;`)
  }
}
