-- NestPad (couple-first) Supabase schema
-- Includes: tables, enums, indexes, triggers, and RLS policies.

-- Extensions
create extension if not exists pgcrypto;

-- Singleton nest ID helper (ensures there is exactly one nest row)
create or replace function public.nestpad_singleton_nest_id()
returns uuid
language sql
immutable
as $$
  select '00000000-0000-0000-0000-000000000001'::uuid;
$$;

-- Enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'notebook_visibility') then
    create type public.notebook_visibility as enum ('shared', 'private');
  end if;

  if not exists (select 1 from pg_type where typname = 'media_kind') then
    create type public.media_kind as enum ('image', 'video');
  end if;

  if not exists (select 1 from pg_type where typname = 'voice_visibility') then
    create type public.voice_visibility as enum ('shared', 'private');
  end if;

  if not exists (select 1 from pg_type where typname = 'capsule_status') then
    create type public.capsule_status as enum ('sealed', 'unsealed');
  end if;

  if not exists (select 1 from pg_type where typname = 'capsule_payload_kind') then
    create type public.capsule_payload_kind as enum (
      'notebook_note',
      'drawing_asset',
      'media_item'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'voice_attachment_kind') then
    create type public.voice_attachment_kind as enum (
      'notebook_note',
      'album'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'drawing_asset_type') then
    create type public.drawing_asset_type as enum ('png', 'pdf');
  end if;

  if not exists (select 1 from pg_type where typname = 'activity_event_type') then
    create type public.activity_event_type as enum (
      'note_edited',
      'photo_added',
      'capsule_sealed',
      'capsule_unsealed',
      'drawing_saved',
      'voice_note_added',
      'daily_checkin_answered'
    );
  end if;
end $$;

-- Triggers
create or replace function public.nestpad_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Max 2 members trigger
create or replace function public.nestpad_limit_nest_members()
returns trigger
language plpgsql
as $$
declare
  member_count integer;
begin
  select count(*)
  into member_count
  from public.nest_members
  where nest_id = new.nest_id;

  if member_count >= 2 then
    raise exception 'This nest is full';
  end if;

  return new;
end;
$$;

-- Keep only latest 10 versions per notebook note
create or replace function public.nestpad_limit_note_versions()
returns trigger
language plpgsql
as $$
begin
  delete from public.notebook_note_versions v
  where v.note_id = new.note_id
    and v.id not in (
      select id
      from public.notebook_note_versions v2
      where v2.note_id = new.note_id
      order by v2.created_at desc
      limit 10
    );

  return new;
end;
$$;

-- Core tables
create table if not exists public.pair_nests (
  id uuid primary key default public.nestpad_singleton_nest_id(),
  created_at timestamptz not null default now()
);

create table if not exists public.nest_members (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (nest_id, user_id)
);

drop trigger if exists nest_members_limit_max_2 on public.nest_members;
create trigger nest_members_limit_max_2
before insert on public.nest_members
for each row
execute function public.nestpad_limit_nest_members();

-- Viewer membership helper (declared after nest_members exists)
create or replace function public.nestpad_is_member()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.nest_members nm
    where nm.user_id = auth.uid()
      and nm.nest_id = nestpad_singleton_nest_id()
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_color text,
  avatar_image_path text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.nestpad_set_updated_at();

-- Smart Notebook
create table if not exists public.notebook_notes (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  visibility public.notebook_visibility not null default 'shared',
  room_id text not null unique,
  doc_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

drop trigger if exists notebook_notes_set_updated_at on public.notebook_notes;
create trigger notebook_notes_set_updated_at
before update on public.notebook_notes
for each row
execute function public.nestpad_set_updated_at();

create table if not exists public.notebook_note_versions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notebook_notes(id) on delete cascade,
  saved_by uuid not null references auth.users(id) on delete cascade,
  doc_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists notebook_note_versions_note_id_created_at_idx
on public.notebook_note_versions (note_id, created_at desc);

drop trigger if exists notebook_note_versions_limit_latest_10 on public.notebook_note_versions;
create trigger notebook_note_versions_limit_latest_10
after insert on public.notebook_note_versions
for each row
execute function public.nestpad_limit_note_versions();

-- Token-based external read-only share links
-- Store a snapshot so external readers don't need to read notebook_notes directly.
create table if not exists public.notebook_share_links (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notebook_notes(id) on delete cascade,
  token text not null unique,
  doc_json jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists notebook_share_links_note_id_idx
on public.notebook_share_links (note_id);

-- Shared Media Album
create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (nest_id, name)
);

create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete cascade,
  media_kind public.media_kind not null,
  caption text,
  emoji_tags text[] not null default '{}',
  storage_path text not null,
  optimized_url text,
  optimized_thumbnail_url text,
  cloudinary_public_id text,
  duration_seconds numeric,
  width int,
  height int,
  created_at timestamptz not null default now()
);

create index if not exists media_items_nest_id_created_at_idx
on public.media_items (nest_id, created_at desc);

-- Multiplayer Drawing Board
create table if not exists public.drawing_boards (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  room_id text not null unique,
  scene_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists drawing_boards_set_updated_at on public.drawing_boards;
create trigger drawing_boards_set_updated_at
before update on public.drawing_boards
for each row
execute function public.nestpad_set_updated_at();

create table if not exists public.drawing_assets (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.drawing_boards(id) on delete cascade,
  asset_type public.drawing_asset_type not null,
  storage_path text not null,
  optimized_url text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists drawing_assets_board_id_created_at_idx
on public.drawing_assets (board_id, created_at desc);

-- Voice Notes + Transcription
create table if not exists public.voice_notes (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  visibility public.voice_visibility not null default 'shared',
  audio_storage_path text not null,
  audio_url text,
  duration_seconds numeric,
  transcript_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists voice_notes_set_updated_at on public.voice_notes;
create trigger voice_notes_set_updated_at
before update on public.voice_notes
for each row
execute function public.nestpad_set_updated_at();

create table if not exists public.voice_note_attachments (
  id uuid primary key default gen_random_uuid(),
  voice_note_id uuid not null references public.voice_notes(id) on delete cascade,
  attachment_kind public.voice_attachment_kind not null,
  attachment_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists voice_note_attachments_kind_id_idx
on public.voice_note_attachments (attachment_kind, attachment_id);

-- Time Capsule
create table if not exists public.capsules (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  unlock_at timestamptz not null,
  status public.capsule_status not null default 'sealed',
  sealed_message text,
  created_at timestamptz not null default now(),
  unsealed_at timestamptz
);

create index if not exists capsules_nest_id_unlock_at_idx
on public.capsules (nest_id, unlock_at);

create table if not exists public.capsule_payloads (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.capsules(id) on delete cascade,
  payload_kind public.capsule_payload_kind not null,
  payload_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists capsule_payloads_capsule_id_idx
on public.capsule_payloads (capsule_id);

-- Activity Feed
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  event_type public.activity_event_type not null,
  actor_id uuid not null references auth.users(id) on delete cascade,
  note_id uuid,
  album_id uuid,
  board_id uuid,
  voice_note_id uuid,
  capsule_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_events_nest_id_created_at_idx
on public.activity_events (nest_id, created_at desc);

-- Daily Check-in (Bonus)
create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  nest_id uuid not null references public.pair_nests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt_date date not null,
  prompt text not null,
  answer text,
  created_at timestamptz not null default now(),
  unique (nest_id, user_id, prompt_date)
);

create index if not exists daily_checkins_nest_id_prompt_date_idx
on public.daily_checkins (nest_id, prompt_date desc);

-- RLS

-- pair_nests
alter table public.pair_nests enable row level security;
drop policy if exists pair_nests_select on public.pair_nests;
create policy pair_nests_select
on public.pair_nests
for select
using (nestpad_is_member());

-- nest_members
alter table public.nest_members enable row level security;
drop policy if exists nest_members_select on public.nest_members;
create policy nest_members_select
on public.nest_members
for select
using (
  auth.uid() is not null
  and nest_id = nestpad_singleton_nest_id()
);

-- profiles
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select
on public.profiles
for select
using (
  nestpad_is_member()
  and exists (
    select 1
    from public.nest_members nm
    where nm.user_id = public.profiles.id
      and nm.nest_id = nestpad_singleton_nest_id()
  )
);

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert
on public.profiles
for insert
with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update
on public.profiles
for update
using (id = auth.uid())
with check (id = auth.uid());

-- notebook_notes
alter table public.notebook_notes enable row level security;
drop policy if exists notebook_notes_select on public.notebook_notes;
create policy notebook_notes_select
on public.notebook_notes
for select
using (
  (
    visibility = 'shared'
    and nestpad_is_member()
    and nest_id = nestpad_singleton_nest_id()
  )
  or (
    visibility = 'private'
    and owner_id = auth.uid()
  )
);

drop policy if exists notebook_notes_insert on public.notebook_notes;
create policy notebook_notes_insert
on public.notebook_notes
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and owner_id = auth.uid()
  and nestpad_is_member()
);

-- Updates for shared notes: only other nest members
drop policy if exists notebook_notes_update_shared on public.notebook_notes;
create policy notebook_notes_update_shared
on public.notebook_notes
for update
using (
  visibility = 'shared'
  and nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
)
with check (
  visibility = 'shared'
  and nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
);

-- Updates for private notes: only the owner
drop policy if exists notebook_notes_update_private on public.notebook_notes;
create policy notebook_notes_update_private
on public.notebook_notes
for update
using (visibility = 'private' and owner_id = auth.uid())
with check (visibility in ('private', 'shared') and owner_id = auth.uid());

-- notebook_note_versions
alter table public.notebook_note_versions enable row level security;
drop policy if exists notebook_note_versions_select on public.notebook_note_versions;
create policy notebook_note_versions_select
on public.notebook_note_versions
for select
using (
  exists (
    select 1
    from public.notebook_notes n
    where n.id = public.notebook_note_versions.note_id
      and (
        (n.visibility = 'shared' and nestpad_is_member())
        or (n.visibility = 'private' and n.owner_id = auth.uid())
      )
  )
);

drop policy if exists notebook_note_versions_insert on public.notebook_note_versions;
create policy notebook_note_versions_insert
on public.notebook_note_versions
for insert
with check (
  saved_by = auth.uid()
  and exists (
    select 1
    from public.notebook_notes n
    where n.id = public.notebook_note_versions.note_id
      and (
        (n.visibility = 'shared' and nestpad_is_member())
        or (n.visibility = 'private' and n.owner_id = auth.uid())
      )
  )
);

-- notebook_share_links: allow anon reads (token-based)
alter table public.notebook_share_links enable row level security;
drop policy if exists notebook_share_links_select on public.notebook_share_links;
create policy notebook_share_links_select
on public.notebook_share_links
for select
using (true);

drop policy if exists notebook_share_links_insert on public.notebook_share_links;
create policy notebook_share_links_insert
on public.notebook_share_links
for insert
with check (
  created_by = auth.uid()
  and nestpad_is_member()
);

-- albums
alter table public.albums enable row level security;
drop policy if exists albums_select on public.albums;
create policy albums_select
on public.albums
for select
using (nestpad_is_member() and nest_id = nestpad_singleton_nest_id());

drop policy if exists albums_insert on public.albums;
create policy albums_insert
on public.albums
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and created_by = auth.uid()
  and nestpad_is_member()
);

drop policy if exists albums_update on public.albums;
create policy albums_update
on public.albums
for update
using (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
)
with check (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
);

-- media_items
alter table public.media_items enable row level security;
drop policy if exists media_items_select on public.media_items;
create policy media_items_select
on public.media_items
for select
using (nestpad_is_member() and nest_id = nestpad_singleton_nest_id());

drop policy if exists media_items_insert on public.media_items;
create policy media_items_insert
on public.media_items
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and uploader_id = auth.uid()
  and nestpad_is_member()
);

drop policy if exists media_items_update on public.media_items;
create policy media_items_update
on public.media_items
for update
using (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
  and uploader_id = auth.uid()
)
with check (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
  and uploader_id = auth.uid()
);

-- drawing_boards
alter table public.drawing_boards enable row level security;
drop policy if exists drawing_boards_select on public.drawing_boards;
create policy drawing_boards_select
on public.drawing_boards
for select
using (nestpad_is_member() and nest_id = nestpad_singleton_nest_id());

drop policy if exists drawing_boards_insert on public.drawing_boards;
create policy drawing_boards_insert
on public.drawing_boards
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and created_by = auth.uid()
  and nestpad_is_member()
);

drop policy if exists drawing_boards_update on public.drawing_boards;
create policy drawing_boards_update
on public.drawing_boards
for update
using (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
)
with check (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
);

-- drawing_assets
alter table public.drawing_assets enable row level security;
drop policy if exists drawing_assets_select on public.drawing_assets;
create policy drawing_assets_select
on public.drawing_assets
for select
using (
  exists (
    select 1
    from public.drawing_boards b
    where b.id = drawing_assets.board_id
      and b.nest_id = nestpad_singleton_nest_id()
      and nestpad_is_member()
  )
);

drop policy if exists drawing_assets_insert on public.drawing_assets;
create policy drawing_assets_insert
on public.drawing_assets
for insert
with check (
  created_by = auth.uid()
  and exists (
    select 1
    from public.drawing_boards b
    where b.id = drawing_assets.board_id
      and b.nest_id = nestpad_singleton_nest_id()
      and nestpad_is_member()
  )
);

-- voice_notes
alter table public.voice_notes enable row level security;
drop policy if exists voice_notes_select on public.voice_notes;
create policy voice_notes_select
on public.voice_notes
for select
using (
  (
    visibility = 'shared'
    and nestpad_is_member()
    and nest_id = nestpad_singleton_nest_id()
  )
  or (
    visibility = 'private'
    and owner_id = auth.uid()
  )
);

drop policy if exists voice_notes_insert on public.voice_notes;
create policy voice_notes_insert
on public.voice_notes
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and owner_id = auth.uid()
  and nestpad_is_member()
);

drop policy if exists voice_notes_update on public.voice_notes;
create policy voice_notes_update
on public.voice_notes
for update
using (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
  and owner_id = auth.uid()
)
with check (
  nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
  and owner_id = auth.uid()
);

-- voice_note_attachments
alter table public.voice_note_attachments enable row level security;
drop policy if exists voice_note_attachments_select on public.voice_note_attachments;
create policy voice_note_attachments_select
on public.voice_note_attachments
for select
using (
  exists (
    select 1
    from public.voice_notes vn
    where vn.id = voice_note_attachments.voice_note_id
      and (
        (vn.visibility = 'shared' and nestpad_is_member())
        or (vn.visibility = 'private' and vn.owner_id = auth.uid())
      )
  )
);

drop policy if exists voice_note_attachments_insert on public.voice_note_attachments;
create policy voice_note_attachments_insert
on public.voice_note_attachments
for insert
with check (
  exists (
    select 1
    from public.voice_notes vn
    where vn.id = voice_note_attachments.voice_note_id
      and (
        (vn.visibility = 'shared' and nestpad_is_member())
        or (vn.visibility = 'private' and vn.owner_id = auth.uid())
      )
  )
);

-- capsules
alter table public.capsules enable row level security;
drop policy if exists capsules_select on public.capsules;
create policy capsules_select
on public.capsules
for select
using (nestpad_is_member() and nest_id = nestpad_singleton_nest_id());

drop policy if exists capsules_insert on public.capsules;
create policy capsules_insert
on public.capsules
for insert
with check (
  nest_id = nestpad_singleton_nest_id()
  and created_by = auth.uid()
  and status = 'sealed'
  and nestpad_is_member()
);

drop policy if exists capsules_update_sealed_only on public.capsules;
create policy capsules_update_sealed_only
on public.capsules
for update
using (
  created_by = auth.uid()
  and status = 'sealed'
  and nest_id = nestpad_singleton_nest_id()
)
with check (
  created_by = auth.uid()
  and status in ('sealed', 'unsealed')
  and nest_id = nestpad_singleton_nest_id()
);

-- capsule_payloads: only readable once unsealed (sealed capsules are blurred/locked in UI)
alter table public.capsule_payloads enable row level security;
drop policy if exists capsule_payloads_select_unsealed_only on public.capsule_payloads;
create policy capsule_payloads_select_unsealed_only
on public.capsule_payloads
for select
using (
  exists (
    select 1
    from public.capsules c
    where c.id = capsule_payloads.capsule_id
      and c.nest_id = nestpad_singleton_nest_id()
      and c.status = 'unsealed'
      and nestpad_is_member()
  )
);

drop policy if exists capsule_payloads_insert_sealed_only on public.capsule_payloads;
create policy capsule_payloads_insert_sealed_only
on public.capsule_payloads
for insert
with check (
  exists (
    select 1
    from public.capsules c
    where c.id = capsule_payloads.capsule_id
      and c.nest_id = nestpad_singleton_nest_id()
      and c.created_by = auth.uid()
      and c.status = 'sealed'
  )
);

-- activity_events
alter table public.activity_events enable row level security;
drop policy if exists activity_events_select on public.activity_events;
create policy activity_events_select
on public.activity_events
for select
using (nestpad_is_member() and nest_id = nestpad_singleton_nest_id());

drop policy if exists activity_events_insert on public.activity_events;
create policy activity_events_insert
on public.activity_events
for insert
with check (
  actor_id = auth.uid()
  and nestpad_is_member()
  and nest_id = nestpad_singleton_nest_id()
);

-- daily_checkins
alter table public.daily_checkins enable row level security;
drop policy if exists daily_checkins_select on public.daily_checkins;
create policy daily_checkins_select
on public.daily_checkins
for select
using (
  nestpad_is_member()
  and daily_checkins.nest_id = nestpad_singleton_nest_id()
  and (
    daily_checkins.user_id = auth.uid()
    or date(
      now() at time zone coalesce(
        (select p.timezone from public.profiles p where p.id = auth.uid()),
        'UTC'
      )
    ) > daily_checkins.prompt_date
  )
);

drop policy if exists daily_checkins_insert on public.daily_checkins;
create policy daily_checkins_insert
on public.daily_checkins
for insert
with check (
  nestpad_is_member()
  and daily_checkins.nest_id = nestpad_singleton_nest_id()
  and daily_checkins.user_id = auth.uid()
);

drop policy if exists daily_checkins_update on public.daily_checkins;
create policy daily_checkins_update
on public.daily_checkins
for update
using (
  nestpad_is_member()
  and daily_checkins.nest_id = nestpad_singleton_nest_id()
  and daily_checkins.user_id = auth.uid()
)
with check (
  nestpad_is_member()
  and daily_checkins.nest_id = nestpad_singleton_nest_id()
  and daily_checkins.user_id = auth.uid()
);

-- Performance: ensure updates replicate reliably for realtime consumers
alter table public.activity_events replica identity full;
alter table public.notebook_notes replica identity full;
alter table public.capsules replica identity full;

