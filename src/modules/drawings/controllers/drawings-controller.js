import {
  EXPORT_APP_NAME,
  EXPORT_FORMAT_VERSION,
} from "@/lib/utils/export-schema";
import { drawingArchiveExportSchema } from "@/modules/drawings/validations/drawing-schema";
import { drawingsService } from "@/modules/drawings/services/drawings-service";

export const drawingsController = {
  async loadEntryDates() {
    return drawingsService.listEntryDates();
  },

  async loadDate(entryDate) {
    return drawingsService.getEntryByDate(entryDate);
  },

  async saveDatePages(entryDate, pages) {
    return drawingsService.upsertOrDeleteEntry({ entry_date: entryDate, pages });
  },

  async loadSavedAssets() {
    return drawingsService.listSavedAssets();
  },

  async savePaintedAsset(payload) {
    return drawingsService.createSavedAsset(payload);
  },

  async deleteSavedAsset(asset) {
    return drawingsService.softDeleteAsset(asset);
  },

  async buildExportPayload() {
    const { entries, assets } = await drawingsService.exportAllWithAssets();
    return {
      application: EXPORT_APP_NAME,
      module: "drawing-archive",
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        recordCount: entries.length,
        savedAssetCount: assets.length,
      },
      config: {
        savedAssets: assets.map((a) => ({
          id: a.id,
          entry_date: a.entry_date,
          title: a.title,
          cloudinary_public_id: a.cloudinary_public_id,
          secure_url: a.secure_url,
          width: a.width,
          height: a.height,
          format: a.format,
          bytes: a.bytes,
          created_at: a.created_at,
        })),
      },
      records: entries.map((e) => ({
        id: e.id,
        entry_date: e.entry_date,
        pages: e.pages || [],
        created_at: e.created_at,
        updated_at: e.updated_at,
      })),
    };
  },

  parseAndValidateBackup(raw) {
    const parsed = drawingArchiveExportSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(
        `Invalid Drawing Archive backup (${issue?.path?.join(".") || "schema"}): ${
          issue?.message || "unrecognized format"
        }`
      );
    }

    const data = parsed.data;
    return {
      version: data.version,
      exportedAt: data.exportedAt,
      summary: `${data.records.length} drawing date(s) and ${
        data.config?.savedAssets?.length || 0
      } Cloudinary painting(s) ready to restore.`,
      validated: data,
    };
  },

  async restoreBackup(validatedData, { strategy }) {
    if (strategy === "replace") {
      return drawingsService.replaceAllAndRestore(validatedData);
    }
    return drawingsService.mergeRestore(validatedData);
  },
};
