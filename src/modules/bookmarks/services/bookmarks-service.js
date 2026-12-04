import { createClient } from "@/lib/supabase/client";
import { normalizeBookmarkUrl } from "@/lib/utils/url";

export const bookmarksService = {
  async fetchMetadata(url) {
    const response = await fetch("/api/bookmarks/metadata", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || "Could not fetch website metadata.");
    }
    return response.json();
  },

  async listAll() {
    const supabase = createClient();
    const [bmRes, folderRes, tagRes, linkRes] = await Promise.all([
      supabase
        .from("bookmarks")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("bookmark_folders")
        .select("*")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("bookmark_tags")
        .select("*")
        .order("name", { ascending: true }),
      supabase.from("bookmark_tag_links").select("bookmark_id, tag_id"),
    ]);

    if (bmRes.error) throw new Error(bmRes.error.message);
    if (folderRes.error) throw new Error(folderRes.error.message);
    if (tagRes.error) throw new Error(tagRes.error.message);
    if (linkRes.error) throw new Error(linkRes.error.message);

    const tagMap = new Map((tagRes.data || []).map((t) => [t.id, t]));
    const tagsByBookmark = new Map();
    for (const link of linkRes.data || []) {
      const tag = tagMap.get(link.tag_id);
      if (!tag) continue;
      const list = tagsByBookmark.get(link.bookmark_id) || [];
      list.push(tag.name);
      tagsByBookmark.set(link.bookmark_id, list);
    }

    const bookmarks = (bmRes.data || []).map((bm) => ({
      ...bm,
      tags: tagsByBookmark.get(bm.id) || [],
    }));

    return {
      bookmarks,
      folders: folderRes.data || [],
      tags: tagRes.data || [],
    };
  },

  async syncBookmarkTags(bookmarkId, userId, tagNames = []) {
    const supabase = createClient();
    const cleaned = Array.from(
      new Set(tagNames.map((t) => t.trim().toLowerCase()).filter(Boolean))
    );

    await supabase
      .from("bookmark_tag_links")
      .delete()
      .eq("bookmark_id", bookmarkId);

    if (cleaned.length === 0) return [];

    const { data: existingTags } = await supabase
      .from("bookmark_tags")
      .select("id, name")
      .eq("user_id", userId)
      .in("name", cleaned);

    const existingMap = new Map(
      (existingTags || []).map((t) => [t.name, t.id])
    );

    const missingNames = cleaned.filter((name) => !existingMap.has(name));
    if (missingNames.length > 0) {
      const { data: insertedTags, error: tagErr } = await supabase
        .from("bookmark_tags")
        .insert(missingNames.map((name) => ({ user_id: userId, name })))
        .select("id, name");

      if (tagErr) throw new Error(tagErr.message);
      for (const t of insertedTags || []) {
        existingMap.set(t.name, t.id);
      }
    }

    const links = cleaned
      .map((name) => ({
        bookmark_id: bookmarkId,
        tag_id: existingMap.get(name),
        user_id: userId,
      }))
      .filter((l) => Boolean(l.tag_id));

    if (links.length > 0) {
      const { error: linkErr } = await supabase
        .from("bookmark_tag_links")
        .insert(links);
      if (linkErr) throw new Error(linkErr.message);
    }

    return cleaned;
  },

  async createBookmark(payload) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const normalized_url = normalizeBookmarkUrl(payload.url);

    // Check duplicate before insert (ignore soft-deleted items in Recycle Bin)
    const { data: duplicate } = await supabase
      .from("bookmarks")
      .select("id, title")
      .eq("user_id", user.id)
      .eq("normalized_url", normalized_url)
      .is("deleted_at", null)
      .maybeSingle();

    if (duplicate) {
      throw new Error(
        `This website is already saved as "${duplicate.title}".`
      );
    }

    const { data: created, error } = await supabase
      .from("bookmarks")
      .insert({
        user_id: user.id,
        url: payload.url,
        normalized_url,
        title: payload.title,
        description: payload.description || "",
        favicon_url: payload.favicon_url || null,
        thumbnail_url: payload.thumbnail_url || null,
        folder_id: payload.folder_id || null,
        is_favorite: Boolean(payload.is_favorite),
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    const tags = await this.syncBookmarkTags(
      created.id,
      user.id,
      payload.tags || []
    );

    return { ...created, tags };
  },

  async updateBookmark(id, payload) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const normalized_url = normalizeBookmarkUrl(payload.url);

    const { data: duplicate } = await supabase
      .from("bookmarks")
      .select("id, title")
      .eq("user_id", user.id)
      .eq("normalized_url", normalized_url)
      .is("deleted_at", null)
      .neq("id", id)
      .maybeSingle();

    if (duplicate) {
      throw new Error(
        `Another bookmark already uses this URL ("${duplicate.title}").`
      );
    }

    const { data: updated, error } = await supabase
      .from("bookmarks")
      .update({
        url: payload.url,
        normalized_url,
        title: payload.title,
        description: payload.description || "",
        favicon_url: payload.favicon_url || null,
        thumbnail_url: payload.thumbnail_url || null,
        folder_id: payload.folder_id || null,
        is_favorite: Boolean(payload.is_favorite),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    const tags = await this.syncBookmarkTags(id, user.id, payload.tags || []);
    return { ...updated, tags };
  },

  async toggleFavorite(id, isFavorite) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("bookmarks")
      .update({ is_favorite: isFavorite })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async deleteBookmark(id) {
    const supabase = createClient();
    const { error } = await supabase
      .from("bookmarks")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error(error.message);
  },

  async createFolder({ name, color }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data, error } = await supabase
      .from("bookmark_folders")
      .insert({ user_id: user.id, name: name.trim(), color })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new Error("A folder with that name already exists.");
      }
      throw new Error(error.message);
    }
    return data;
  },

  async deleteFolder(id) {
    const supabase = createClient();
    const { error } = await supabase
      .from("bookmark_folders")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error(error.message);
  },

  async replaceAllAndRestore(validated) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", user.id)
      .is("deleted_at", null);
    await supabase
      .from("bookmark_folders")
      .delete()
      .eq("user_id", user.id)
      .is("deleted_at", null);
    await supabase.from("bookmark_tags").delete().eq("user_id", user.id);

    return this.mergeRestore(validated);
  },

  async mergeRestore(validated) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data: existingFolders } = await supabase
      .from("bookmark_folders")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    const folderByName = new Map(
      (existingFolders || []).map((f) => [f.name.toLowerCase(), f.id])
    );

    // Ensure folders from backup exist
    for (const folder of validated.config?.folders || []) {
      const key = folder.name.trim().toLowerCase();
      if (!key || folderByName.has(key)) continue;
      const { data: createdFolder } = await supabase
        .from("bookmark_folders")
        .insert({
          user_id: user.id,
          name: folder.name.trim(),
          color: folder.color || "#6366f1",
        })
        .select("*")
        .single();
      if (createdFolder) {
        folderByName.set(key, createdFolder.id);
      }
    }

    const { data: existingBookmarks } = await supabase
      .from("bookmarks")
      .select("normalized_url")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    const existingUrls = new Set(
      (existingBookmarks || []).map((b) => b.normalized_url)
    );

    let imported = 0;
    let skipped = 0;
    const failed = [];

    for (let i = 0; i < validated.records.length; i++) {
      const rec = validated.records[i];
      let normalizedUrl;
      try {
        normalizedUrl = normalizeBookmarkUrl(rec.url);
      } catch (err) {
        failed.push(`Bookmark #${i + 1} (${rec.title}): ${err.message}`);
        continue;
      }

      if (existingUrls.has(normalizedUrl)) {
        skipped++;
        continue;
      }

      let folderId = null;
      if (rec.folder_name) {
        const key = rec.folder_name.trim().toLowerCase();
        if (folderByName.has(key)) {
          folderId = folderByName.get(key);
        } else {
          const { data: createdFolder } = await supabase
            .from("bookmark_folders")
            .insert({ user_id: user.id, name: rec.folder_name.trim() })
            .select("*")
            .single();
          if (createdFolder) {
            folderByName.set(key, createdFolder.id);
            folderId = createdFolder.id;
          }
        }
      }

      const { data: created, error } = await supabase
        .from("bookmarks")
        .insert({
          user_id: user.id,
          url: rec.url,
          normalized_url: normalizedUrl,
          title: rec.title,
          description: rec.description || "",
          favicon_url: rec.favicon_url || null,
          thumbnail_url: rec.thumbnail_url || null,
          folder_id: folderId,
          is_favorite: Boolean(rec.is_favorite),
        })
        .select("*")
        .single();

      if (error) {
        failed.push(`Bookmark "${rec.title}": ${error.message}`);
        continue;
      }

      if (Array.isArray(rec.tags) && rec.tags.length > 0) {
        await this.syncBookmarkTags(created.id, user.id, rec.tags);
      }

      existingUrls.add(normalizedUrl);
      imported++;
    }

    return { imported, skipped, failed };
  },
};
