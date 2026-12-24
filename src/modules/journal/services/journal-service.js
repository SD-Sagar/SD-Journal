import { createClient } from "@/lib/supabase/client";
import { deleteImageFromCloudinary } from "@/lib/cloudinary/client";
import {
  buildJournalPreviewText,
  compactTipTapJson,
} from "@/modules/journal/utils/storage-optimizer";
import { summarizeJournalEntryForSearch } from "@/modules/journal/utils/search-indexer";

export const EMPTY_JOURNAL_DOC = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export const journalService = {
  async listEntryDates() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("journal_entries")
      .select("id, entry_date, title, mood, word_count, is_special, content_json")
      .order("entry_date", { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []).map(summarizeJournalEntryForSearch);
  },

  async getEntryByDate(entryDate) {
    const supabase = createClient();
    const { data: entry, error } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("entry_date", entryDate)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!entry) return { entry: null, attachments: [] };

    const { data: attachments, error: attError } = await supabase
      .from("journal_image_attachments")
      .select("*")
      .eq("journal_entry_id", entry.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (attError) throw new Error(attError.message);
    return { entry, attachments: attachments || [] };
  },

  async upsertEntry({ entry_date, title, content_json, content_text, mood, word_count, is_special }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const compactedJson = compactTipTapJson(content_json || EMPTY_JOURNAL_DOC);
    const previewText = buildJournalPreviewText(content_text, 200);

    const payload = {
      user_id: user.id,
      entry_date,
      title: title || "",
      content_json: compactedJson,
      content_text: previewText,
      mood: mood || null,
      word_count: word_count || 0,
    };
    if (typeof is_special === "boolean") {
      payload.is_special = is_special;
    }

    const { data, error } = await supabase
      .from("journal_entries")
      .upsert(payload, { onConflict: "user_id,entry_date" })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async toggleSpecial(entryId, isSpecial) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("journal_entries")
      .update({ is_special: isSpecial })
      .eq("id", entryId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async deleteEntryIfNoAttachments(entryId) {
    if (!entryId) return false;
    const supabase = createClient();
    const { count, error: countErr } = await supabase
      .from("journal_image_attachments")
      .select("id", { count: "exact", head: true })
      .eq("journal_entry_id", entryId);

    if (countErr || (count ?? 0) > 0) return false;

    const { error } = await supabase
      .from("journal_entries")
      .delete()
      .eq("id", entryId);

    if (error) throw new Error(error.message);
    return true;
  },

  async createAttachment({
    journal_entry_id,
    sentence_id,
    cloudinary_public_id,
    secure_url,
    width,
    height,
    format,
    bytes,
    caption = "",
    sort_order = 0,
  }) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data, error } = await supabase
      .from("journal_image_attachments")
      .insert({
        user_id: user.id,
        journal_entry_id,
        sentence_id,
        cloudinary_public_id,
        secure_url,
        width,
        height,
        format,
        bytes,
        caption,
        sort_order,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async replaceAttachment(attachmentId, newAsset) {
    const supabase = createClient();
    const { data: existing, error: fetchErr } = await supabase
      .from("journal_image_attachments")
      .select("*")
      .eq("id", attachmentId)
      .single();

    if (fetchErr) throw new Error(fetchErr.message);

    const { data: updated, error } = await supabase
      .from("journal_image_attachments")
      .update({
        cloudinary_public_id: newAsset.cloudinary_public_id,
        secure_url: newAsset.secure_url,
        width: newAsset.width,
        height: newAsset.height,
        format: newAsset.format,
        bytes: newAsset.bytes,
      })
      .eq("id", attachmentId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    if (
      existing?.cloudinary_public_id &&
      existing.cloudinary_public_id !== newAsset.cloudinary_public_id
    ) {
      deleteImageFromCloudinary(existing.cloudinary_public_id).catch(() => {});
    }

    return updated;
  },

  async deleteAttachment(attachment) {
    const supabase = createClient();
    const { error } = await supabase
      .from("journal_image_attachments")
      .delete()
      .eq("id", attachment.id);

    if (error) throw new Error(error.message);

    if (attachment.cloudinary_public_id) {
      deleteImageFromCloudinary(attachment.cloudinary_public_id).catch(() => {});
    }
  },

  async relinkSentenceAttachments(oldSentenceId, newSentenceId, journalEntryId) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("journal_image_attachments")
      .update({ sentence_id: newSentenceId })
      .eq("journal_entry_id", journalEntryId)
      .eq("sentence_id", oldSentenceId)
      .select("*");

    if (error) throw new Error(error.message);
    return data || [];
  },

  async exportAllEntriesWithAttachments() {
    const supabase = createClient();
    const [entriesRes, attRes] = await Promise.all([
      supabase
        .from("journal_entries")
        .select("*")
        .order("entry_date", { ascending: true }),
      supabase
        .from("journal_image_attachments")
        .select("*")
        .order("sort_order", { ascending: true }),
    ]);

    if (entriesRes.error) throw new Error(entriesRes.error.message);
    if (attRes.error) throw new Error(attRes.error.message);

    const attByEntry = new Map();
    for (const att of attRes.data || []) {
      const list = attByEntry.get(att.journal_entry_id) || [];
      list.push(att);
      attByEntry.set(att.journal_entry_id, list);
    }

    return (entriesRes.data || []).map((entry) => ({
      ...entry,
      attachments: attByEntry.get(entry.id) || [],
    }));
  },

  async replaceAllAndRestore(records) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    // Attachments cascade-delete when entries are deleted
    const { error: delErr } = await supabase
      .from("journal_entries")
      .delete()
      .eq("user_id", user.id);

    if (delErr) throw new Error(delErr.message);

    return this.mergeRestore(records);
  },

  async mergeRestore(records) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated.");

    const { data: existing, error: fetchErr } = await supabase
      .from("journal_entries")
      .select("id, entry_date")
      .eq("user_id", user.id);

    if (fetchErr) throw new Error(fetchErr.message);

    const existingDates = new Set((existing || []).map((e) => e.entry_date));

    let imported = 0;
    let skipped = 0;
    const failed = [];

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (existingDates.has(rec.entry_date)) {
        skipped++;
        continue;
      }

      const { data: createdEntry, error: entryErr } = await supabase
        .from("journal_entries")
        .insert({
          user_id: user.id,
          entry_date: rec.entry_date,
          title: rec.title || "",
          content_json: compactTipTapJson(rec.content_json || EMPTY_JOURNAL_DOC),
          content_text: buildJournalPreviewText(rec.content_text || "", 200),
          mood: rec.mood || null,
          word_count: rec.word_count || 0,
        })
        .select("*")
        .single();

      if (entryErr) {
        failed.push(`Entry ${rec.entry_date}: ${entryErr.message}`);
        continue;
      }

      if (Array.isArray(rec.attachments) && rec.attachments.length > 0) {
        const attachmentRows = rec.attachments.map((att, idx) => ({
          user_id: user.id,
          journal_entry_id: createdEntry.id,
          sentence_id: att.sentence_id,
          cloudinary_public_id: att.cloudinary_public_id,
          secure_url: att.secure_url,
          width: att.width ?? null,
          height: att.height ?? null,
          format: att.format ?? null,
          bytes: att.bytes ?? null,
          caption: att.caption || "",
          sort_order: att.sort_order ?? idx,
        }));

        const { error: attErr } = await supabase
          .from("journal_image_attachments")
          .insert(attachmentRows);

        if (attErr) {
          failed.push(
            `Attachments for ${rec.entry_date}: ${attErr.message}`
          );
        }
      }

      imported++;
      existingDates.add(rec.entry_date);
    }

    return { imported, skipped, failed };
  },
};
