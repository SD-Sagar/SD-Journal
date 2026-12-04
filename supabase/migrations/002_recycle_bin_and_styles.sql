-- ============================================================================
-- SD-Journal — Migration 002: Recycle Bin (5-day retention) & Font Styles
-- ============================================================================
-- Run this in the Supabase SQL Editor after 001_initial_schema.sql.
-- ============================================================================

-- 1. Soft-delete (`deleted_at`) columns
alter table public.sticky_notes
  add column if not exists deleted_at timestamptz default null,
  add column if not exists font_style text not null default 'sans';

alter table public.bookmarks
  add column if not exists deleted_at timestamptz default null;

alter table public.bookmark_folders
  add column if not exists deleted_at timestamptz default null;

-- 2. Partial unique indexes so soft-deleted items in Recycle Bin
--    do not block adding a new active bookmark or folder with the same URL/name
alter table public.bookmarks
  drop constraint if exists uq_bookmarks_user_url;

create unique index if not exists uq_bookmarks_user_url_active
  on public.bookmarks (user_id, normalized_url)
  where deleted_at is null;

alter table public.bookmark_folders
  drop constraint if exists uq_bookmark_folders_user_name;

create unique index if not exists uq_bookmark_folders_user_name_active
  on public.bookmark_folders (user_id, name)
  where deleted_at is null;

-- 3. Indexes for Recycle Bin listing & 5-day expiry purge
create index if not exists idx_sticky_notes_deleted_at
  on public.sticky_notes (user_id, deleted_at)
  where deleted_at is not null;

create index if not exists idx_bookmarks_deleted_at
  on public.bookmarks (user_id, deleted_at)
  where deleted_at is not null;

create index if not exists idx_bookmark_folders_deleted_at
  on public.bookmark_folders (user_id, deleted_at)
  where deleted_at is not null;

-- 4. Server-side helper function to purge items older than 5 days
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
end;
$$;
