import { createClient } from "@/lib/supabase/client";
import { isDrawingEntryEmpty } from "@/modules/drawings/utils/drawing-engine";
import { summarizeDrawingEntryForSearch } from "@/modules/journal/utils/search-indexer";

export const drawingsService = {
  async listEntryDates() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("drawing_entries")
      .select(
        "id, entry_date, page_count, element_count, is_special, updated_at, pages"
      )
      .order("entry_date", { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []).map(summarizeDrawingEntryForSearch);
  },

  async getEntryByDate(entryDate) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("drawing_entries")
      .select("*")
      .eq("entry_date", entryDate)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data || null;
  },

  async upsertOrDeleteEntry({ entry_date, pages }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    if (isDrawingEntryEmpty(pages)) {
      const { error } = await supabase
        .from("drawing_entries")
        .delete()
        .eq("user_id", user.id)
        .eq("entry_date", entry_date);

      if (error) throw new Error(error.message);
      return { deleted: true, entry: null };
    }

    const elementCount = pages.reduce(
      (sum, p) => sum + (Array.isArray(p.elements) ? p.elements.length : 0),
      0
    );

    const { data, error } = await supabase
      .from("drawing_entries")
      .upsert(
        {
          user_id: user.id,
          entry_date,
          pages,
          page_count: pages.length,
          element_count: elementCount,
        },
        { onConflict: "user_id,entry_date" }
      )
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return { deleted: false, entry: data };
  },

  async toggleSpecial(entryId, isSpecial) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("drawing_entries")
      .update({ is_special: isSpecial })
      .eq("id", entryId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async listSavedAssets() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("drawing_assets")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async createSavedAsset({
    entry_date,
    title,
    cloudinary_public_id,
    secure_url,
    width,
    height,
    format,
    bytes,
  }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data, error } = await supabase
      .from("drawing_assets")
      .insert({
        user_id: user.id,
        entry_date: entry_date || null,
        title: title || "",
        cloudinary_public_id,
        secure_url,
        width: width ?? null,
        height: height ?? null,
        format: format ?? null,
        bytes: bytes ?? null,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async softDeleteAsset(asset) {
    const supabase = createClient();
    const { error } = await supabase
      .from("drawing_assets")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", asset.id);

    if (error) throw new Error(error.message);
  },

  async exportAllWithAssets() {
    const supabase = createClient();
    const [entriesRes, assetsRes] = await Promise.all([
      supabase
        .from("drawing_entries")
        .select("*")
        .order("entry_date", { ascending: true }),
      supabase
        .from("drawing_assets")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
    ]);

    if (entriesRes.error) throw new Error(entriesRes.error.message);
    if (assetsRes.error) throw new Error(assetsRes.error.message);

    return {
      entries: entriesRes.data || [],
      assets: assetsRes.data || [],
    };
  },

  async replaceAllAndRestore(validated) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    await supabase.from("drawing_entries").delete().eq("user_id", user.id);
    await supabase
      .from("drawing_assets")
      .delete()
      .eq("user_id", user.id)
      .is("deleted_at", null);

    return this.mergeRestore(validated);
  },

  async mergeRestore(validated) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const [existingEntriesRes, existingAssetsRes] = await Promise.all([
      supabase
        .from("drawing_entries")
        .select("entry_date")
        .eq("user_id", user.id),
      supabase
        .from("drawing_assets")
        .select("cloudinary_public_id")
        .eq("user_id", user.id)
        .is("deleted_at", null),
    ]);

    const existingDates = new Set(
      (existingEntriesRes.data || []).map((e) => e.entry_date)
    );
    const existingPublicIds = new Set(
      (existingAssetsRes.data || []).map((a) => a.cloudinary_public_id)
    );

    let imported = 0;
    let skipped = 0;
    const failed = [];

    for (const rec of validated.records) {
      if (existingDates.has(rec.entry_date) || isDrawingEntryEmpty(rec.pages)) {
        skipped++;
        continue;
      }

      const elementCount = rec.pages.reduce(
        (sum, p) => sum + (Array.isArray(p.elements) ? p.elements.length : 0),
        0
      );

      const { error } = await supabase.from("drawing_entries").insert({
        user_id: user.id,
        entry_date: rec.entry_date,
        pages: rec.pages,
        page_count: rec.pages.length,
        element_count: elementCount,
      });

      if (error) {
        failed.push(`Drawing ${rec.entry_date}: ${error.message}`);
      } else {
        imported++;
        existingDates.add(rec.entry_date);
      }
    }

    for (const asset of validated.config?.savedAssets || []) {
      if (existingPublicIds.has(asset.cloudinary_public_id)) continue;
      await supabase.from("drawing_assets").insert({
        user_id: user.id,
        entry_date: asset.entry_date || null,
        title: asset.title || "",
        cloudinary_public_id: asset.cloudinary_public_id,
        secure_url: asset.secure_url,
        width: asset.width ?? null,
        height: asset.height ?? null,
        format: asset.format ?? null,
        bytes: asset.bytes ?? null,
      });
      existingPublicIds.add(asset.cloudinary_public_id);
    }

    return { imported, skipped, failed };
  },
};
