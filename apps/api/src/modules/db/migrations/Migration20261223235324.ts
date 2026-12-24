import { Migration } from '@mikro-orm/migrations'

export class Migration20261223235324 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "assistant_message" drop constraint if exists "assistant_message_role_check";`)

    this.addSql(`alter table "assistant_message" add constraint "assistant_message_role_check" check("role" in ('user', 'assistant', 'system'));`)
  }

  override async down(): Promise<void> {
    // Conversations holding system messages cannot be kept without them (history is append-only)
    this.addSql(`delete from "assistant_conversation" where "id" in (select "conversationId" from "assistant_message" where "role" = 'system');`)
    this.addSql(`alter table "assistant_message" drop constraint if exists "assistant_message_role_check";`)

    this.addSql(`alter table "assistant_message" add constraint "assistant_message_role_check" check("role" in ('user', 'assistant'));`)
  }
}
