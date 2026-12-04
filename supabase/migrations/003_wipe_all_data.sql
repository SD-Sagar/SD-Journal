-- WARNING: Irreversible! Deletes ALL user accounts, sessions, profiles,
-- sticky notes, journal entries, photo attachments, bookmarks, folders, and tags.

begin;

truncate table
  public.bookmark_tag_links,
  public.bookmark_tags,
  public.bookmarks,
  public.bookmark_folders,
  public.journal_image_attachments,
  public.journal_entries,
  public.sticky_notes,
  public.profiles
restart identity cascade;

delete from auth.users;

commit;