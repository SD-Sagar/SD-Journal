import {
  EXPORT_APP_NAME,
  EXPORT_FORMAT_VERSION,
} from "@/lib/utils/export-schema";
import {
  passwordArchiveExportSchema,
  passwordEntryInputSchema,
} from "@/modules/passwords/validations/password-schema";
import { passwordsService } from "@/modules/passwords/services/passwords-service";

export const passwordsController = {
  async loadEntries() {
    return passwordsService.listEntries();
  },

  async create(input) {
    const parsed = passwordEntryInputSchema.parse(input);
    return passwordsService.createEntry(parsed);
  },

  async update(id, patch) {
    return passwordsService.updateEntry(id, patch);
  },

  async remove(entry) {
    return passwordsService.deleteEntry(entry);
  },

  async buildExportPayload() {
    const entries = await passwordsService.listEntries();
    return {
      application: EXPORT_APP_NAME,
      module: "password-archive",
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        recordCount: entries.length,
        pinnedCount: entries.filter((n) => n.is_pinned).length,
        archivedCount: entries.filter((n) => n.is_archived).length,
      },
      config: {
        supportedLengths: [6, 8, 16, 32, 64],
      },
      records: entries.map((n) => ({
        id: n.id,
        title: n.title,
        username: n.username,
        password: n.password,
        website_url: n.website_url,
        notes: n.notes,
        is_pinned: n.is_pinned,
        is_archived: n.is_archived,
        bg_type: n.bg_type,
        bg_color: n.bg_color,
        bg_image_url: n.bg_image_url,
        bg_image_public_id: n.bg_image_public_id,
        bg_image_position: n.bg_image_position,
        bg_overlay_opacity: Number(n.bg_overlay_opacity ?? 0.35),
        generator_config: n.generator_config || null,
        created_at: n.created_at,
        updated_at: n.updated_at,
      })),
    };
  },

  parseAndValidateBackup(raw) {
    const parsed = passwordArchiveExportSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(
        `Invalid Password Archive backup (${issue?.path?.join(".") || "schema"}): ${
          issue?.message || "unrecognized format"
        }`
      );
    }

    const data = parsed.data;
    return {
      version: data.version,
      exportedAt: data.exportedAt,
      summary: `${data.records.length} saved password entry(s) ready to restore.`,
      validated: data,
    };
  },

  async restoreBackup(validatedData, { strategy }) {
    if (strategy === "replace") {
      return passwordsService.replaceAllAndRestore(validatedData.records);
    }
    return passwordsService.mergeRestore(validatedData.records);
  },
};
