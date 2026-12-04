import {
  EXPORT_APP_NAME,
  EXPORT_FORMAT_VERSION,
} from "@/lib/utils/export-schema";
import {
  stickyNoteInputSchema,
  stickyNotesExportSchema,
} from "@/modules/sticky-notes/validations/sticky-note-schema";
import { stickyNotesService } from "@/modules/sticky-notes/services/sticky-notes-service";

export const stickyNotesController = {
  async loadNotes() {
    return stickyNotesService.listNotes();
  },

  async create(input) {
    const parsed = stickyNoteInputSchema.parse(input);
    return stickyNotesService.createNote(parsed);
  },

  async update(id, patch) {
    return stickyNotesService.updateNote(id, patch);
  },

  async remove(note) {
    return stickyNotesService.deleteNote(note);
  },

  async buildExportPayload() {
    const notes = await stickyNotesService.listNotes();
    return {
      application: EXPORT_APP_NAME,
      module: "sticky-notes",
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        recordCount: notes.length,
        pinnedCount: notes.filter((n) => n.is_pinned).length,
        archivedCount: notes.filter((n) => n.is_archived).length,
      },
      config: {
        supportedBackgroundTypes: ["color", "preset_image", "custom_image"],
      },
      records: notes.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        is_pinned: n.is_pinned,
        is_archived: n.is_archived,
        bg_type: n.bg_type,
        bg_color: n.bg_color,
        bg_image_url: n.bg_image_url,
        bg_image_public_id: n.bg_image_public_id,
        bg_image_position: n.bg_image_position,
        bg_overlay_opacity: Number(n.bg_overlay_opacity ?? 0.35),
        font_style: n.font_style || "sans",
        sort_order: n.sort_order,
        created_at: n.created_at,
        updated_at: n.updated_at,
      })),
    };
  },

  parseAndValidateBackup(raw) {
    const parsed = stickyNotesExportSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(
        `Invalid Sticky Notes backup (${issue?.path?.join(".") || "schema"}): ${
          issue?.message || "unrecognized format"
        }`
      );
    }

    const data = parsed.data;
    return {
      version: data.version,
      exportedAt: data.exportedAt,
      summary: `${data.records.length} sticky note(s) ready to restore.`,
      validated: data,
    };
  },

  async restoreBackup(validatedData, { strategy }) {
    if (strategy === "replace") {
      return stickyNotesService.replaceAllAndRestore(validatedData.records);
    }
    return stickyNotesService.mergeRestore(validatedData.records);
  },
};
