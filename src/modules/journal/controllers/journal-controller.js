import {
  EXPORT_APP_NAME,
  EXPORT_FORMAT_VERSION,
} from "@/lib/utils/export-schema";
import { journalExportSchema } from "@/modules/journal/validations/journal-schema";
import { journalService } from "@/modules/journal/services/journal-service";
import { extractPlainTextFromDoc } from "@/modules/journal/utils/storage-optimizer";

export const journalController = {
  async loadEntryDates() {
    return journalService.listEntryDates();
  },

  async loadDate(entryDate) {
    return journalService.getEntryByDate(entryDate);
  },

  async saveEntry(payload) {
    return journalService.upsertEntry(payload);
  },

  async deleteEntryIfEmpty(entryId) {
    return journalService.deleteEntryIfNoAttachments(entryId);
  },

  async addAttachment(payload) {
    return journalService.createAttachment(payload);
  },

  async replaceAttachment(attachmentId, asset) {
    return journalService.replaceAttachment(attachmentId, asset);
  },

  async removeAttachment(attachment) {
    return journalService.deleteAttachment(attachment);
  },

  async relinkSentence(oldSentenceId, newSentenceId, journalEntryId) {
    return journalService.relinkSentenceAttachments(
      oldSentenceId,
      newSentenceId,
      journalEntryId
    );
  },

  async buildExportPayload() {
    const entries = await journalService.exportAllEntriesWithAttachments();
    const totalAttachments = entries.reduce(
      (sum, e) => sum + (e.attachments?.length || 0),
      0
    );

    return {
      application: EXPORT_APP_NAME,
      module: "journal",
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        recordCount: entries.length,
        attachmentCount: totalAttachments,
      },
      config: {
        editorFormat: "tiptap-json",
        sentenceMarkName: "sentenceAttachment",
      },
      records: entries.map((e) => ({
        id: e.id,
        entry_date: e.entry_date,
        title: e.title,
        content_json: e.content_json,
        content_text:
          extractPlainTextFromDoc(e.content_json) || e.content_text || "",
        mood: e.mood,
        word_count: e.word_count,
        created_at: e.created_at,
        updated_at: e.updated_at,
        attachments: (e.attachments || []).map((a) => ({
          id: a.id,
          sentence_id: a.sentence_id,
          cloudinary_public_id: a.cloudinary_public_id,
          secure_url: a.secure_url,
          width: a.width,
          height: a.height,
          format: a.format,
          bytes: a.bytes,
          caption: a.caption,
          sort_order: a.sort_order,
        })),
      })),
    };
  },

  parseAndValidateBackup(raw) {
    const parsed = journalExportSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(
        `Invalid Journal backup (${issue?.path?.join(".") || "schema"}): ${
          issue?.message || "unrecognized format"
        }`
      );
    }

    const data = parsed.data;
    const attachmentTotal = data.records.reduce(
      (sum, r) => sum + (r.attachments?.length || 0),
      0
    );

    return {
      version: data.version,
      exportedAt: data.exportedAt,
      summary: `${data.records.length} diary date(s) and ${attachmentTotal} sentence photo attachment(s) ready to restore.`,
      validated: data,
    };
  },

  async restoreBackup(validatedData, { strategy }) {
    if (strategy === "replace") {
      return journalService.replaceAllAndRestore(validatedData.records);
    }
    return journalService.mergeRestore(validatedData.records);
  },
};
