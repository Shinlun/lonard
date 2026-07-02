import { Migration } from '@mikro-orm/migrations';

export class Migration20260702175612 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table "auth_user" ("id" uuid not null default gen_random_uuid(), "name" varchar(255) not null, "email" varchar(255) not null, "emailVerified" boolean not null default false, "password_modified" boolean not null default false, "role" text check ("role" in ('user', 'admin')) not null default 'user', "banned" boolean not null default false, "banReason" varchar(255) null, "banExpires" timestamptz null, "ui_preferences" jsonb not null default '{"theme":"dark","language":"fr","primaryColor":"emerald"}', "email_preferences" jsonb not null default '{"newContent":true,"eventsReminders":true,"recaps":true}', "createdAt" timestamptz not null, "updatedAt" timestamptz not null, "member_id" uuid null, constraint "auth_user_pkey" primary key ("id"));`);
    this.addSql(`alter table "auth_user" add constraint "auth_user_email_unique" unique ("email");`);
    this.addSql(`alter table "auth_user" add constraint "auth_user_member_id_unique" unique ("member_id");`);

    this.addSql(`create table "auth_session" ("id" uuid not null default gen_random_uuid(), "expiresAt" timestamptz not null, "token" varchar(255) not null, "impersonated_by" varchar(255) null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, "ipAddress" varchar(255) null, "userAgent" varchar(255) null, "userId" uuid not null, constraint "auth_session_pkey" primary key ("id"));`);
    this.addSql(`alter table "auth_session" add constraint "auth_session_token_unique" unique ("token");`);

    this.addSql(`create table "member" ("id" uuid not null default gen_random_uuid(), "legacy_id" uuid null, "first_name" varchar(255) not null, "last_name" varchar(255) not null, "birth_name" varchar(255) null, "nickname" varchar(255) null, "birth_date" timestamptz null, "death_date" timestamptz null, "gender" text check ("gender" in ('male', 'female', 'other', 'unknown')) not null default 'unknown', "email" varchar(255) null, "address" text null, "city" varchar(255) null, "zip" varchar(255) null, "country" varchar(255) null, "phone_number" varchar(255) null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, "avatar_id" uuid null, "created_by" uuid null, "full_name1" text generated always as 
    (COALESCE(first_name, '') || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END) STORED
     null, "full_name2" text generated always as 
    (COALESCE(first_name, '') || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END) STORED
     null, "nickname_full1" text generated always as 
    (COALESCE(nickname, '') || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END) STORED
     null, "nickname_full2" text generated always as 
    (COALESCE(nickname, '') || 
      CASE WHEN last_name IS NULL THEN '' ELSE ' ' || last_name END || 
      CASE WHEN birth_name IS NULL THEN '' ELSE ' ' || birth_name END) STORED
     null, constraint "member_pkey" primary key ("id"));`);
    this.addSql(`create index "member_legacy_id_index" on "member" ("legacy_id");`);
    this.addSql(`alter table "member" add constraint "member_legacy_id_unique" unique ("legacy_id");`);
    this.addSql(`create index "member_first_name_index" on "member" ("first_name");`);
    this.addSql(`create index "member_last_name_index" on "member" ("last_name");`);
    this.addSql(`create index "member_birth_name_index" on "member" ("birth_name");`);
    this.addSql(`create index "member_nickname_index" on "member" ("nickname");`);
    this.addSql(`alter table "member" add constraint "member_avatar_id_unique" unique ("avatar_id");`);
    this.addSql(`create index "member_full_name1_index" on "member" ("full_name1");`);
    this.addSql(`create index "member_full_name2_index" on "member" ("full_name2");`);
    this.addSql(`create index "member_nickname_full1_index" on "member" ("nickname_full1");`);
    this.addSql(`create index "member_nickname_full2_index" on "member" ("nickname_full2");`);

    this.addSql(`create table "relation" ("id" uuid not null default gen_random_uuid(), "legacy_id" uuid null, "type" text check ("type" in ('parent', 'spouse', 'partner')) not null, "member1Id" uuid not null, "member2Id" uuid not null, "startedAt" timestamptz null, "endedAt" timestamptz null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, constraint "relation_pkey" primary key ("id"));`);
    this.addSql(`create index "relation_legacy_id_index" on "relation" ("legacy_id");`);
    this.addSql(`alter table "relation" add constraint "relation_legacy_id_unique" unique ("legacy_id");`);
    this.addSql(`create index "relation_member1Id_index" on "relation" ("member1Id");`);
    this.addSql(`create index "relation_member2Id_index" on "relation" ("member2Id");`);
    this.addSql(`alter table "relation" add constraint "relation_member1Id_member2Id_unique" unique ("member1Id", "member2Id");`);

    this.addSql(`create table "post" ("id" uuid not null default gen_random_uuid(), "legacy_id" uuid null, "title" varchar(255) null, "content" text null, "publishedAt" timestamptz null, "createdAt" timestamptz not null, "updatedAt" timestamptz null, "authorId" uuid null, constraint "post_pkey" primary key ("id"));`);
    this.addSql(`create index "post_legacy_id_index" on "post" ("legacy_id");`);
    this.addSql(`alter table "post" add constraint "post_legacy_id_unique" unique ("legacy_id");`);

    this.addSql(`create table "notification" ("id" uuid not null default gen_random_uuid(), "type" text check ("type" in ('NEW_COMMENT', 'NEW_REACTION', 'MENTIONED_IN_COMMENT', 'MENTIONED_IN_POST', 'MENTIONED_IN_EVENT', 'INVITED_TO_EVENT')) not null, "targetId" varchar(255) not null, "createdAt" timestamptz not null, "updatedAt" timestamptz null, "archivedAt" timestamptz null, "memberId" uuid not null, constraint "notification_pkey" primary key ("id"));`);

    this.addSql(`create table "media" ("id" uuid not null default gen_random_uuid(), "legacy_id" uuid null, "type" text check ("type" in ('image', 'video', 'audio')) not null, "bucket_name" varchar(255) not null, "file_name" varchar(255) not null, "thumbnail_file_name" varchar(255) null, "medium_file_name" varchar(255) null, "width" int null, "height" int null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "uploaded_by" uuid null, constraint "media_pkey" primary key ("id"));`);
    this.addSql(`create index "media_legacy_id_index" on "media" ("legacy_id");`);
    this.addSql(`alter table "media" add constraint "media_legacy_id_unique" unique ("legacy_id");`);

    this.addSql(`create table "post_medias" ("post_id" uuid not null, "media_id" uuid not null, constraint "post_medias_pkey" primary key ("post_id", "media_id"));`);

    this.addSql(`create table "event" ("id" uuid not null default gen_random_uuid(), "title" varchar(255) not null, "description" text null, "startDate" timestamptz not null, "endDate" timestamptz not null, "createdAt" timestamptz not null, "all_day" boolean not null default false, "type" text check ("type" in ('BIRTHDAY', 'EVENT', 'ANNIVERSARY')) not null default 'EVENT', "recurrence" jsonb null, "public" boolean not null default true, "memberId" uuid not null, "relationId" uuid null, "postId" uuid null, constraint "event_pkey" primary key ("id"));`);
    this.addSql(`create index "event_title_index" on "event" ("title");`);
    this.addSql(`alter table "event" add constraint "event_postId_unique" unique ("postId");`);

    this.addSql(`create table "event_guests" ("event_id" uuid not null, "member_id" uuid not null, constraint "event_guests_pkey" primary key ("event_id", "member_id"));`);

    this.addSql(`create table "comment" ("id" uuid not null default gen_random_uuid(), "legacy_id" uuid null, "content" text not null, "postId" uuid not null, "authorId" uuid null, "createdAt" timestamptz not null, "updatedAt" timestamptz null, constraint "comment_pkey" primary key ("id"));`);
    this.addSql(`create index "comment_legacy_id_index" on "comment" ("legacy_id");`);
    this.addSql(`alter table "comment" add constraint "comment_legacy_id_unique" unique ("legacy_id");`);

    this.addSql(`create table "reaction" ("id" uuid not null default gen_random_uuid(), "type" text check ("type" in ('like', 'love', 'smile', 'frown')) not null, "createdAt" timestamptz not null, "updatedAt" timestamptz null, "postId" uuid null, "commentId" uuid null, "memberId" uuid not null, constraint "reaction_pkey" primary key ("id"));`);

    this.addSql(`create table "auth_account" ("id" uuid not null default gen_random_uuid(), "accountId" varchar(255) not null, "providerId" varchar(255) not null, "userId" uuid not null, "accessToken" varchar(255) null, "refreshToken" varchar(255) null, "idToken" varchar(255) null, "accessTokenExpiresAt" timestamptz null, "refreshTokenExpiresAt" timestamptz null, "scope" varchar(255) null, "password" varchar(255) null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, constraint "auth_account_pkey" primary key ("id"));`);

    this.addSql(`create table "auth_verification" ("id" uuid not null default gen_random_uuid(), "identifier" varchar(255) not null, "value" varchar(255) not null, "expiresAt" timestamptz not null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, constraint "auth_verification_pkey" primary key ("id"));`);

    this.addSql(`alter table "auth_user" add constraint "auth_user_member_id_foreign" foreign key ("member_id") references "member" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "auth_session" add constraint "auth_session_userId_foreign" foreign key ("userId") references "auth_user" ("id") on update cascade;`);

    this.addSql(`alter table "member" add constraint "member_avatar_id_foreign" foreign key ("avatar_id") references "media" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "member" add constraint "member_created_by_foreign" foreign key ("created_by") references "auth_user" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "relation" add constraint "relation_member1Id_foreign" foreign key ("member1Id") references "member" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "relation" add constraint "relation_member2Id_foreign" foreign key ("member2Id") references "member" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "post" add constraint "post_authorId_foreign" foreign key ("authorId") references "member" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "notification" add constraint "notification_memberId_foreign" foreign key ("memberId") references "member" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "media" add constraint "media_uploaded_by_foreign" foreign key ("uploaded_by") references "member" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "post_medias" add constraint "post_medias_post_id_foreign" foreign key ("post_id") references "post" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "post_medias" add constraint "post_medias_media_id_foreign" foreign key ("media_id") references "media" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "event" add constraint "event_memberId_foreign" foreign key ("memberId") references "member" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "event" add constraint "event_relationId_foreign" foreign key ("relationId") references "relation" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "event" add constraint "event_postId_foreign" foreign key ("postId") references "post" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "event_guests" add constraint "event_guests_event_id_foreign" foreign key ("event_id") references "event" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "event_guests" add constraint "event_guests_member_id_foreign" foreign key ("member_id") references "member" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "comment" add constraint "comment_postId_foreign" foreign key ("postId") references "post" ("id") on update cascade;`);
    this.addSql(`alter table "comment" add constraint "comment_authorId_foreign" foreign key ("authorId") references "member" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "reaction" add constraint "reaction_postId_foreign" foreign key ("postId") references "post" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "reaction" add constraint "reaction_commentId_foreign" foreign key ("commentId") references "comment" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "reaction" add constraint "reaction_memberId_foreign" foreign key ("memberId") references "member" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "auth_account" add constraint "auth_account_userId_foreign" foreign key ("userId") references "auth_user" ("id") on update cascade;`);
  }

}
