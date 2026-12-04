import { createClient } from "@/lib/supabase/server";
import { RecycleBinWorkspace } from "@/modules/recycle-bin/components/recycle-bin-workspace";
import { getRecycleCutoffIso } from "@/modules/recycle-bin/services/recycle-bin-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Recycle Bin — SD-Journal",
};

export default async function RecycleBinPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cutoffIso = getRecycleCutoffIso();

  // Purge expired items (> 5 days) directly on load
  await Promise.all([
    supabase
      .from("sticky_notes")
      .delete()
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .lte("deleted_at", cutoffIso),
    supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .lte("deleted_at", cutoffIso),
    supabase
      .from("bookmark_folders")
      .delete()
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .lte("deleted_at", cutoffIso),
  ]);

  const [notesRes, bookmarksRes, foldersRes] = await Promise.all([
    supabase
      .from("sticky_notes")
      .select("*")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase
      .from("bookmark_folders")
      .select("*")
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
  ]);

  const initialItems = [
    ...(notesRes.data || []).map((n) => ({
      uid: `note-${n.id}`,
      kind: "note",
      id: n.id,
      title: n.title || "Untitled note",
      subtitle: n.content || "Empty sticky note",
      deleted_at: n.deleted_at,
      raw: n,
    })),
    ...(bookmarksRes.data || []).map((b) => ({
      uid: `bookmark-${b.id}`,
      kind: "bookmark",
      id: b.id,
      title: b.title || b.url,
      subtitle: b.url,
      deleted_at: b.deleted_at,
      raw: b,
    })),
    ...(foldersRes.data || []).map((f) => ({
      uid: `folder-${f.id}`,
      kind: "folder",
      id: f.id,
      title: f.name,
      subtitle: "Bookmark folder",
      deleted_at: f.deleted_at,
      raw: f,
    })),
  ].sort((a, b) => new Date(b.deleted_at) - new Date(a.deleted_at));

  return <RecycleBinWorkspace initialItems={initialItems} />;
}
