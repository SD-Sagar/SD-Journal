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
    supabase
      .from("password_archive")
      .delete()
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .lte("deleted_at", cutoffIso),
    supabase
      .from("drawing_assets")
      .delete()
      .eq("user_id", user.id)
      .not("deleted_at", "is", null)
      .lte("deleted_at", cutoffIso),
  ]);

  const [notesRes, bookmarksRes, foldersRes, passwordsRes, drawingsRes] =
    await Promise.all([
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
      supabase
        .from("password_archive")
        .select("*")
        .eq("user_id", user.id)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("drawing_assets")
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
    ...(passwordsRes.data || []).map((p) => ({
      uid: `password-${p.id}`,
      kind: "password",
      id: p.id,
      title: p.title || "Untitled password",
      subtitle: p.username || "Password archive entry",
      deleted_at: p.deleted_at,
      raw: p,
    })),
    ...(drawingsRes.data || []).map((d) => ({
      uid: `drawing-${d.id}`,
      kind: "drawing",
      id: d.id,
      title: d.title || "Untitled Painting",
      subtitle: d.entry_date
        ? `Drawing Archive (${d.entry_date})`
        : "Saved Cloudinary painting",
      deleted_at: d.deleted_at,
      raw: d,
    })),
  ].sort((a, b) => new Date(b.deleted_at) - new Date(a.deleted_at));

  return <RecycleBinWorkspace initialItems={initialItems} />;
}
