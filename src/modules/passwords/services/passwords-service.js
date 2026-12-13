import { createClient } from "@/lib/supabase/client";

export const passwordsService = {
  async listEntries() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("password_archive")
      .select("*")
      .is("deleted_at", null)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async createEntry(payload) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data, error } = await supabase
      .from("password_archive")
      .insert({
        ...payload,
        user_id: user.id,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async updateEntry(id, patch) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("password_archive")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async deleteEntry(entry) {
    const supabase = createClient();
    const { error } = await supabase
      .from("password_archive")
      .update({
        deleted_at: new Date().toISOString(),
        is_pinned: false,
      })
      .eq("id", entry.id);

    if (error) throw new Error(error.message);
  },

  async replaceAllAndRestore(records) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { error: deleteErr } = await supabase
      .from("password_archive")
      .delete()
      .eq("user_id", user.id)
      .is("deleted_at", null);

    if (deleteErr) throw new Error(deleteErr.message);

    return this.mergeRestore(records);
  },

  async mergeRestore(records) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data: existingEntries, error: fetchErr } = await supabase
      .from("password_archive")
      .select("id, title, username, password")
      .eq("user_id", user.id)
      .is("deleted_at", null);

    if (fetchErr) throw new Error(fetchErr.message);

    const existingIds = new Set((existingEntries || []).map((n) => n.id));
    const existingFingerprints = new Set(
      (existingEntries || []).map(
        (n) =>
          `${(n.title || "").trim()}::${(n.username || "").trim()}::${
            n.password || ""
          }`
      )
    );

    let imported = 0;
    let skipped = 0;
    const failed = [];

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const fp = `${(rec.title || "").trim()}::${(
        rec.username || ""
      ).trim()}::${rec.password || ""}`;

      if ((rec.id && existingIds.has(rec.id)) || existingFingerprints.has(fp)) {
        skipped++;
        continue;
      }

      const { error } = await supabase.from("password_archive").insert({
        user_id: user.id,
        title: rec.title || "",
        username: rec.username || "",
        password: rec.password || "",
        website_url: rec.website_url || "",
        notes: rec.notes || "",
        is_pinned: Boolean(rec.is_pinned),
        is_archived: Boolean(rec.is_archived),
        bg_type: rec.bg_type || "color",
        bg_color: rec.bg_color || "default",
        bg_image_url: rec.bg_image_url || null,
        bg_image_public_id: rec.bg_image_public_id || null,
        bg_image_position: rec.bg_image_position || "center",
        bg_overlay_opacity: rec.bg_overlay_opacity ?? 0.35,
        generator_config: rec.generator_config || null,
      });

      if (error) {
        failed.push(
          `Password #${i + 1} (${rec.title || "Untitled"}): ${error.message}`
        );
      } else {
        imported++;
        existingFingerprints.add(fp);
      }
    }

    return { imported, skipped, failed };
  },
};
