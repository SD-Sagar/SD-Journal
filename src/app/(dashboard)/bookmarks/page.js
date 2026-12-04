import { createClient } from "@/lib/supabase/server";
import { BookmarksWorkspace } from "@/modules/bookmarks/components/bookmarks-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bookmark Saver — SD-Journal",
};

export default async function BookmarksPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [bmRes, folderRes, tagRes, linkRes] = await Promise.all([
    supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("bookmark_folders")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    supabase.from("bookmark_tags").select("*").eq("user_id", user.id),
    supabase
      .from("bookmark_tag_links")
      .select("bookmark_id, tag_id")
      .eq("user_id", user.id),
  ]);

  const tagMap = new Map((tagRes.data || []).map((t) => [t.id, t]));
  const tagsByBookmark = new Map();
  for (const link of linkRes.data || []) {
    const tag = tagMap.get(link.tag_id);
    if (!tag) continue;
    const list = tagsByBookmark.get(link.bookmark_id) || [];
    list.push(tag.name);
    tagsByBookmark.set(link.bookmark_id, list);
  }

  const initialBookmarks = (bmRes.data || []).map((bm) => ({
    ...bm,
    tags: tagsByBookmark.get(bm.id) || [],
  }));

  return (
    <BookmarksWorkspace
      initialBookmarks={initialBookmarks}
      initialFolders={folderRes.data || []}
    />
  );
}
