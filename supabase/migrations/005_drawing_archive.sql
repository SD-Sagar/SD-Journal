-- ============================================================================
-- SD-Journal — Migration 005: Drawing Archive (Vector Pages & Saved Paintings)
-- ============================================================================
-- Run this in the Supabase SQL Editor after migrations 001, 002, and 004.
-- ============================================================================

-- 1. Date-based Vector Drawing Entries (multi-page JSON per date)
create table if not exists public.drawing_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  pages jsonb not null default '[]'::jsonb,
  page_count integer not null default 1,
  element_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_drawing_user_date unique (user_id, entry_date)
);

create index if not exists idx_drawing_entries_user_date
  on public.drawing_entries (user_id, entry_date desc);

drop trigger if exists trg_drawing_entries_updated_at on public.drawing_entries;
create trigger trg_drawing_entries_updated_at
  before update on public.drawing_entries
  for each row execute function public.set_updated_at();

alter table public.drawing_entries enable row level security;

drop policy if exists "Users can view own drawing entries" on public.drawing_entries;
create policy "Users can view own drawing entries"
  on public.drawing_entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own drawing entries" on public.drawing_entries;
create policy "Users can insert own drawing entries"
  on public.drawing_entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own drawing entries" on public.drawing_entries;
create policy "Users can update own drawing entries"
  on public.drawing_entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own drawing entries" on public.drawing_entries;
create policy "Users can delete own drawing entries"
  on public.drawing_entries for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.drawing_entries to authenticated;

-- 2. Saved Cloudinary Paintings Gallery (strictly isolated to Drawing Archive)
create table if not exists public.drawing_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date,
  title text not null default '',
  cloudinary_public_id text not null,
  secure_url text not null,
  width integer,
  height integer,
  format text,
  bytes integer,
  deleted_at timestamptz default null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_drawing_assets_user_active
  on public.drawing_assets (user_id, created_at desc)
  where deleted_at is null;

create index if not exists idx_drawing_assets_deleted_at
  on public.drawing_assets (user_id, deleted_at)
  where deleted_at is not null;

drop trigger if exists trg_drawing_assets_updated_at on public.drawing_assets;
create trigger trg_drawing_assets_updated_at
  before update on public.drawing_assets
  for each row execute function public.set_updated_at();

alter table public.drawing_assets enable row level security;

drop policy if exists "Users can view own drawing assets" on public.drawing_assets;
create policy "Users can view own drawing assets"
  on public.drawing_assets for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own drawing assets" on public.drawing_assets;
create policy "Users can insert own drawing assets"
  on public.drawing_assets for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own drawing assets" on public.drawing_assets;
create policy "Users can update own drawing assets"
  on public.drawing_assets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own drawing assets" on public.drawing_assets;
create policy "Users can delete own drawing assets"
  on public.drawing_assets for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.drawing_assets to authenticated;

-- 3. Update 5-day Recycle Bin purge function to include drawing_assets
create or replace function public.purge_expired_recycle_bin()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cutoff timestamptz := timezone('utc', now()) - interval '5 days';
begin
  delete from public.sticky_notes where deleted_at is not null and deleted_at <= cutoff;
  delete from public.bookmarks where deleted_at is not null and deleted_at <= cutoff;
  delete from public.bookmark_folders where deleted_at is not null and deleted_at <= cutoff;
  delete from public.password_archive where deleted_at is not null and deleted_at <= cutoff;
  delete from public.drawing_assets where deleted_at is not null and deleted_at <= cutoff;
end;
$$;
