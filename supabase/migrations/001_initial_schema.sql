-- ============================================================================
-- SD-Journal — Initial PostgreSQL & Supabase RLS Schema
-- ============================================================================
-- Run this migration in the Supabase SQL Editor (or via `supabase db push`).
-- Ensure Email Confirmation is disabled in Supabase Dashboard:
--   Authentication -> Providers -> Email -> Confirm email = OFF
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Shared trigger function to automatically update `updated_at`
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  theme_preference text not null default 'system'
    check (theme_preference in ('light', 'dark', 'system')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Automatically create a profile row when a user registers via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. Sticky Notes
-- ----------------------------------------------------------------------------
create table if not exists public.sticky_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  content text not null default '',
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  bg_type text not null default 'color'
    check (bg_type in ('color', 'preset_image', 'custom_image')),
  bg_color text not null default 'default',
  bg_image_url text,
  bg_image_public_id text,
  bg_image_position text not null default 'center',
  bg_overlay_opacity numeric(3,2) not null default 0.35
    check (bg_overlay_opacity >= 0 and bg_overlay_opacity <= 0.9),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_sticky_notes_user_state
  on public.sticky_notes (user_id, is_archived, is_pinned, updated_at desc);

drop trigger if exists trg_sticky_notes_updated_at on public.sticky_notes;
create trigger trg_sticky_notes_updated_at
  before update on public.sticky_notes
  for each row execute function public.set_updated_at();

alter table public.sticky_notes enable row level security;

drop policy if exists "Users can view own sticky notes" on public.sticky_notes;
create policy "Users can view own sticky notes"
  on public.sticky_notes for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own sticky notes" on public.sticky_notes;
create policy "Users can insert own sticky notes"
  on public.sticky_notes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own sticky notes" on public.sticky_notes;
create policy "Users can update own sticky notes"
  on public.sticky_notes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own sticky notes" on public.sticky_notes;
create policy "Users can delete own sticky notes"
  on public.sticky_notes for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Personal Journal Entries
-- ----------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  title text not null default '',
  content_json jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_text text not null default '',
  mood text,
  word_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_journal_user_date unique (user_id, entry_date)
);

create index if not exists idx_journal_entries_user_date
  on public.journal_entries (user_id, entry_date desc);

drop trigger if exists trg_journal_entries_updated_at on public.journal_entries;
create trigger trg_journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

alter table public.journal_entries enable row level security;

drop policy if exists "Users can view own journal entries" on public.journal_entries;
create policy "Users can view own journal entries"
  on public.journal_entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own journal entries" on public.journal_entries;
create policy "Users can insert own journal entries"
  on public.journal_entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own journal entries" on public.journal_entries;
create policy "Users can update own journal entries"
  on public.journal_entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own journal entries" on public.journal_entries;
create policy "Users can delete own journal entries"
  on public.journal_entries for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. Journal Sentence Image Attachments
-- ----------------------------------------------------------------------------
create table if not exists public.journal_image_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journal_entry_id uuid not null references public.journal_entries(id) on delete cascade,
  sentence_id uuid not null,
  cloudinary_public_id text not null,
  secure_url text not null,
  width integer,
  height integer,
  format text,
  bytes integer,
  caption text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_journal_attachments_entry_sentence
  on public.journal_image_attachments (user_id, journal_entry_id, sentence_id, sort_order);

drop trigger if exists trg_journal_attachments_updated_at on public.journal_image_attachments;
create trigger trg_journal_attachments_updated_at
  before update on public.journal_image_attachments
  for each row execute function public.set_updated_at();

alter table public.journal_image_attachments enable row level security;

drop policy if exists "Users can view own journal attachments" on public.journal_image_attachments;
create policy "Users can view own journal attachments"
  on public.journal_image_attachments for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own journal attachments" on public.journal_image_attachments;
create policy "Users can insert own journal attachments"
  on public.journal_image_attachments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own journal attachments" on public.journal_image_attachments;
create policy "Users can update own journal attachments"
  on public.journal_image_attachments for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own journal attachments" on public.journal_image_attachments;
create policy "Users can delete own journal attachments"
  on public.journal_image_attachments for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Bookmark Folders
-- ----------------------------------------------------------------------------
create table if not exists public.bookmark_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#6366f1',
  icon text not null default 'folder',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_bookmark_folders_user_name unique (user_id, name)
);

create index if not exists idx_bookmark_folders_user
  on public.bookmark_folders (user_id, name);

drop trigger if exists trg_bookmark_folders_updated_at on public.bookmark_folders;
create trigger trg_bookmark_folders_updated_at
  before update on public.bookmark_folders
  for each row execute function public.set_updated_at();

alter table public.bookmark_folders enable row level security;

drop policy if exists "Users can view own bookmark folders" on public.bookmark_folders;
create policy "Users can view own bookmark folders"
  on public.bookmark_folders for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own bookmark folders" on public.bookmark_folders;
create policy "Users can insert own bookmark folders"
  on public.bookmark_folders for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own bookmark folders" on public.bookmark_folders;
create policy "Users can update own bookmark folders"
  on public.bookmark_folders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own bookmark folders" on public.bookmark_folders;
create policy "Users can delete own bookmark folders"
  on public.bookmark_folders for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. Bookmarks
-- ----------------------------------------------------------------------------
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.bookmark_folders(id) on delete set null,
  url text not null,
  normalized_url text not null,
  title text not null,
  description text not null default '',
  favicon_url text,
  thumbnail_url text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_bookmarks_user_url unique (user_id, normalized_url)
);

create index if not exists idx_bookmarks_user_created
  on public.bookmarks (user_id, created_at desc);

create index if not exists idx_bookmarks_user_folder
  on public.bookmarks (user_id, folder_id);

drop trigger if exists trg_bookmarks_updated_at on public.bookmarks;
create trigger trg_bookmarks_updated_at
  before update on public.bookmarks
  for each row execute function public.set_updated_at();

alter table public.bookmarks enable row level security;

drop policy if exists "Users can view own bookmarks" on public.bookmarks;
create policy "Users can view own bookmarks"
  on public.bookmarks for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own bookmarks" on public.bookmarks;
create policy "Users can insert own bookmarks"
  on public.bookmarks for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own bookmarks" on public.bookmarks;
create policy "Users can update own bookmarks"
  on public.bookmarks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own bookmarks" on public.bookmarks;
create policy "Users can delete own bookmarks"
  on public.bookmarks for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7. Bookmark Tags & Links
-- ----------------------------------------------------------------------------
create table if not exists public.bookmark_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint uq_bookmark_tags_user_name unique (user_id, name)
);

create index if not exists idx_bookmark_tags_user
  on public.bookmark_tags (user_id, name);

alter table public.bookmark_tags enable row level security;

drop policy if exists "Users can view own bookmark tags" on public.bookmark_tags;
create policy "Users can view own bookmark tags"
  on public.bookmark_tags for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own bookmark tags" on public.bookmark_tags;
create policy "Users can insert own bookmark tags"
  on public.bookmark_tags for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own bookmark tags" on public.bookmark_tags;
create policy "Users can update own bookmark tags"
  on public.bookmark_tags for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own bookmark tags" on public.bookmark_tags;
create policy "Users can delete own bookmark tags"
  on public.bookmark_tags for delete
  using (auth.uid() = user_id);

create table if not exists public.bookmark_tag_links (
  bookmark_id uuid not null references public.bookmarks(id) on delete cascade,
  tag_id uuid not null references public.bookmark_tags(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (bookmark_id, tag_id)
);

create index if not exists idx_bookmark_tag_links_tag
  on public.bookmark_tag_links (user_id, tag_id);

alter table public.bookmark_tag_links enable row level security;

drop policy if exists "Users can view own bookmark tag links" on public.bookmark_tag_links;
create policy "Users can view own bookmark tag links"
  on public.bookmark_tag_links for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own bookmark tag links" on public.bookmark_tag_links;
create policy "Users can insert own bookmark tag links"
  on public.bookmark_tag_links for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own bookmark tag links" on public.bookmark_tag_links;
create policy "Users can delete own bookmark tag links"
  on public.bookmark_tag_links for delete
  using (auth.uid() = user_id);

-- Ensure authenticated role has explicit privileges on all application tables
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.sticky_notes to authenticated;
grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert, update, delete on public.journal_image_attachments to authenticated;
grant select, insert, update, delete on public.bookmark_folders to authenticated;
grant select, insert, update, delete on public.bookmarks to authenticated;
grant select, insert, update, delete on public.bookmark_tags to authenticated;
grant select, insert, update, delete on public.bookmark_tag_links to authenticated;
