import { Migration } from '@mikro-orm/migrations'

export class Migration20261223233736 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "assistant_conversation" ("id" uuid not null default gen_random_uuid(), "userId" uuid not null, "createdAt" timestamptz not null, "lastMessageAt" timestamptz not null, constraint "assistant_conversation_pkey" primary key ("id"));`)
    this.addSql(`alter table "assistant_conversation" add constraint "assistant_conversation_userId_unique" unique ("userId");`)
    this.addSql(`create index "assistant_conversation_lastMessageAt_index" on "assistant_conversation" ("lastMessageAt");`)

    this.addSql(`create table "assistant_message" ("id" uuid not null default gen_random_uuid(), "conversationId" uuid not null, "position" int not null, "role" text check ("role" in ('user', 'assistant')) not null, "content" jsonb not null, "createdAt" timestamptz not null, constraint "assistant_message_pkey" primary key ("id"));`)
    this.addSql(`alter table "assistant_message" add constraint "assistant_message_conversationId_position_unique" unique ("conversationId", "position");`)

    this.addSql(`alter table "assistant_conversation" add constraint "assistant_conversation_userId_foreign" foreign key ("userId") references "auth_user" ("id") on update cascade on delete cascade;`)

    this.addSql(`alter table "assistant_message" add constraint "assistant_message_conversationId_foreign" foreign key ("conversationId") references "assistant_conversation" ("id") on update cascade on delete cascade;`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "assistant_message" drop constraint "assistant_message_conversationId_foreign";`)

    this.addSql(`drop table if exists "assistant_conversation" cascade;`)

    this.addSql(`drop table if exists "assistant_message" cascade;`)
  }
}
