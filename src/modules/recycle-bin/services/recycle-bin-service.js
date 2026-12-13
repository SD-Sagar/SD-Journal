import { createClient } from "@/lib/supabase/client";
import { deleteImageFromCloudinary } from "@/lib/cloudinary/client";

export const RECYCLE_RETENTION_DAYS = 5;
const RETENTION_MS = RECYCLE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function getRecycleCutoffIso() {
  return new Date(Date.now() - RETENTION_MS).toISOString();
}

export function getRemainingRetention(deletedAtIso) {
  const deletedMs = new Date(deletedAtIso).getTime();
  const expiresAtMs = deletedMs + RETENTION_MS;
  const remainingMs = Math.max(0, expiresAtMs - Date.now());
  const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
  const hours = Math.floor(
    (remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)
  );

  if (remainingMs <= 0) return "Expiring now";
  if (days >= 1) return `${days}d ${hours}h left`;
  if (hours >= 1) return `${hours}h left`;
  const mins = Math.max(1, Math.ceil(remainingMs / 60000));
  return `${mins}m left`;
}

export const recycleBinService = {
  async purgeExpired() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const cutoffIso = new Date(Date.now() - RETENTION_MS).toISOString();

    // Clean up Cloudinary images on expired sticky notes, password cards & saved drawings first
    const [{ data: expiredNotes }, { data: expiredPasswords }, { data: expiredDrawings }] =
      await Promise.all([
        supabase
          .from("sticky_notes")
          .select("id, bg_type, bg_image_public_id")
          .eq("user_id", user.id)
          .not("deleted_at", "is", null)
          .lte("deleted_at", cutoffIso),
        supabase
          .from("password_archive")
          .select("id, bg_type, bg_image_public_id")
          .eq("user_id", user.id)
          .not("deleted_at", "is", null)
          .lte("deleted_at", cutoffIso),
        supabase
          .from("drawing_assets")
          .select("id, cloudinary_public_id")
          .eq("user_id", user.id)
          .not("deleted_at", "is", null)
          .lte("deleted_at", cutoffIso),
      ]);

    for (const item of [...(expiredNotes || []), ...(expiredPasswords || [])]) {
      if (item.bg_type === "custom_image" && item.bg_image_public_id) {
        deleteImageFromCloudinary(item.bg_image_public_id).catch(() => {});
      }
    }
    for (const drawing of expiredDrawings || []) {
      if (drawing.cloudinary_public_id) {
        deleteImageFromCloudinary(drawing.cloudinary_public_id).catch(() => {});
      }
    }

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
  },

  async listAll() {
    await this.purgeExpired();
    const supabase = createClient();

    const [notesRes, bookmarksRes, foldersRes, passwordsRes, drawingsRes] =
      await Promise.all([
        supabase
          .from("sticky_notes")
          .select("*")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
        supabase
          .from("bookmarks")
          .select("*")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
        supabase
          .from("bookmark_folders")
          .select("*")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
        supabase
          .from("password_archive")
          .select("*")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
        supabase
          .from("drawing_assets")
          .select("*")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
      ]);

    if (notesRes.error) throw new Error(notesRes.error.message);
    if (bookmarksRes.error) throw new Error(bookmarksRes.error.message);
    if (foldersRes.error) throw new Error(foldersRes.error.message);
    if (passwordsRes.error) throw new Error(passwordsRes.error.message);
    if (drawingsRes.error && drawingsRes.error.code !== "42P01") {
      // Allow Recycle Bin to keep working before 005_drawing_archive.sql is executed
      const msg = drawingsRes.error.message || "";
      if (!msg.includes("drawing_assets")) {
        throw new Error(msg);
      }
    }

    const unified = [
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
    ];

    unified.sort((a, b) => new Date(b.deleted_at) - new Date(a.deleted_at));
    return unified;
  },

  async restoreItem(item) {
    const supabase = createClient();

    if (item.kind === "note") {
      const { error } = await supabase
        .from("sticky_notes")
        .update({ deleted_at: null })
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.kind === "bookmark") {
      const { error } = await supabase
        .from("bookmarks")
        .update({ deleted_at: null })
        .eq("id", item.id);
      if (error) {
        if (error.code === "23505") {
          throw new Error(
            "An active bookmark with this exact URL already exists."
          );
        }
        throw new Error(error.message);
      }
      return;
    }

    if (item.kind === "folder") {
      const { error } = await supabase
        .from("bookmark_folders")
        .update({ deleted_at: null })
        .eq("id", item.id);
      if (error) {
        if (error.code === "23505") {
          throw new Error(
            "An active folder with this name already exists."
          );
        }
        throw new Error(error.message);
      }
      return;
    }

    if (item.kind === "password") {
      const { error } = await supabase
        .from("password_archive")
        .update({ deleted_at: null })
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.kind === "drawing") {
      const { error } = await supabase
        .from("drawing_assets")
        .update({ deleted_at: null })
        .eq("id", item.id);
      if (error) throw new Error(error.message);
    }
  },

  async deletePermanently(item) {
    const supabase = createClient();

    if (item.kind === "note") {
      const { error } = await supabase
        .from("sticky_notes")
        .delete()
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      if (
        item.raw?.bg_type === "custom_image" &&
        item.raw?.bg_image_public_id
      ) {
        deleteImageFromCloudinary(item.raw.bg_image_public_id).catch(() => {});
      }
      return;
    }

    if (item.kind === "password") {
      const { error } = await supabase
        .from("password_archive")
        .delete()
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      if (
        item.raw?.bg_type === "custom_image" &&
        item.raw?.bg_image_public_id
      ) {
        deleteImageFromCloudinary(item.raw.bg_image_public_id).catch(() => {});
      }
      return;
    }

    if (item.kind === "bookmark") {
      const { error } = await supabase
        .from("bookmarks")
        .delete()
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.kind === "folder") {
      const { error } = await supabase
        .from("bookmark_folders")
        .delete()
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.kind === "drawing") {
      const { error } = await supabase
        .from("drawing_assets")
        .delete()
        .eq("id", item.id);
      if (error) throw new Error(error.message);
      if (item.raw?.cloudinary_public_id) {
        deleteImageFromCloudinary(item.raw.cloudinary_public_id).catch(
          () => {}
        );
      }
    }
  },

  async emptyAll(items = []) {
    for (const item of items) {
      await this.deletePermanently(item);
    }
  },
};
