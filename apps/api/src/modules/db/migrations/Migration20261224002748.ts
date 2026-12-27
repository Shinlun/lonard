import { Migration } from '@mikro-orm/migrations'

export class Migration20261224002748 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "assistant_action" ("id" uuid not null default gen_random_uuid(), "userId" uuid not null, "conversationId" uuid not null, "toolUseId" varchar(255) not null, "type" varchar(255) not null, "payload" jsonb not null, "card" jsonb not null, "snapshot" jsonb null, "status" text check ("status" in ('pending', 'running', 'done', 'cancelled', 'expired', 'failed')) not null default 'pending', "reason" text check ("reason" in ('cancelled_by_user', 'replaced', 'data_changed', 'step_failed')) null, "steps" jsonb not null, "expiresAt" timestamptz not null, "outcomeReportedAt" timestamptz null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, constraint "assistant_action_pkey" primary key ("id"));`)
    this.addSql(`create index "assistant_action_userId_status_index" on "assistant_action" ("userId", "status");`)

    this.addSql(`alter table "assistant_action" add constraint "assistant_action_userId_foreign" foreign key ("userId") references "auth_user" ("id") on update cascade on delete cascade;`)
    this.addSql(`alter table "assistant_action" add constraint "assistant_action_conversationId_foreign" foreign key ("conversationId") references "assistant_conversation" ("id") on update cascade on delete cascade;`)
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "assistant_action" cascade;`)
  }
}
