-- ============================================================================
-- SD-Journal — Migration 004: Password Archive + 5-Day Recycle Bin Support
-- ============================================================================
-- Run this in the Supabase SQL Editor after 001 and 002.
-- ============================================================================

create table if not exists public.password_archive (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  username text not null default '',
  password text not null default '',
  website_url text not null default '',
  notes text not null default '',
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
  generator_config jsonb,
  deleted_at timestamptz default null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_password_archive_user_state
  on public.password_archive (user_id, is_archived, is_pinned, updated_at desc)
  where deleted_at is null;

create index if not exists idx_password_archive_deleted_at
  on public.password_archive (user_id, deleted_at)
  where deleted_at is not null;

drop trigger if exists trg_password_archive_updated_at on public.password_archive;
create trigger trg_password_archive_updated_at
  before update on public.password_archive
  for each row execute function public.set_updated_at();

alter table public.password_archive enable row level security;

drop policy if exists "Users can view own password entries" on public.password_archive;
create policy "Users can view own password entries"
  on public.password_archive for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own password entries" on public.password_archive;
create policy "Users can insert own password entries"
  on public.password_archive for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own password entries" on public.password_archive;
create policy "Users can update own password entries"
  on public.password_archive for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own password entries" on public.password_archive;
create policy "Users can delete own password entries"
  on public.password_archive for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.password_archive to authenticated;

-- Update 5-day purge helper to also clean up expired password archive items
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
end;
$$;
