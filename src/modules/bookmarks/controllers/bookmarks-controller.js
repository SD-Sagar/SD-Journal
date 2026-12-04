import {
  EXPORT_APP_NAME,
  EXPORT_FORMAT_VERSION,
} from "@/lib/utils/export-schema";
import {
  bookmarkInputSchema,
  bookmarksExportSchema,
  folderInputSchema,
} from "@/modules/bookmarks/validations/bookmark-schema";
import { bookmarksService } from "@/modules/bookmarks/services/bookmarks-service";

export const bookmarksController = {
  async loadAll() {
    return bookmarksService.listAll();
  },

  async lookupMetadata(url) {
    return bookmarksService.fetchMetadata(url);
  },

  async createBookmark(input) {
    const parsed = bookmarkInputSchema.parse(input);
    return bookmarksService.createBookmark(parsed);
  },

  async updateBookmark(id, input) {
    const parsed = bookmarkInputSchema.parse(input);
    return bookmarksService.updateBookmark(id, parsed);
  },

  async toggleFavorite(id, isFavorite) {
    return bookmarksService.toggleFavorite(id, isFavorite);
  },

  async removeBookmark(id) {
    return bookmarksService.deleteBookmark(id);
  },

  async createFolder(input) {
    const parsed = folderInputSchema.parse(input);
    return bookmarksService.createFolder(parsed);
  },

  async removeFolder(id) {
    return bookmarksService.deleteFolder(id);
  },

  async buildExportPayload() {
    const { bookmarks, folders } = await bookmarksService.listAll();
    const folderNameById = new Map(folders.map((f) => [f.id, f.name]));

    return {
      application: EXPORT_APP_NAME,
      module: "bookmarks",
      version: EXPORT_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        recordCount: bookmarks.length,
        folderCount: folders.length,
      },
      config: {
        folders: folders.map((f) => ({ name: f.name, color: f.color })),
      },
      records: bookmarks.map((b) => ({
        id: b.id,
        url: b.url,
        normalized_url: b.normalized_url,
        title: b.title,
        description: b.description,
        favicon_url: b.favicon_url,
        thumbnail_url: b.thumbnail_url,
        folder_name: b.folder_id ? folderNameById.get(b.folder_id) || null : null,
        is_favorite: b.is_favorite,
        tags: b.tags || [],
        created_at: b.created_at,
      })),
    };
  },

  parseAndValidateBackup(raw) {
    const parsed = bookmarksExportSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(
        `Invalid Bookmarks backup (${issue?.path?.join(".") || "schema"}): ${
          issue?.message || "unrecognized format"
        }`
      );
    }

    const data = parsed.data;
    return {
      version: data.version,
      exportedAt: data.exportedAt,
      summary: `${data.records.length} bookmark(s) and ${
        data.config?.folders?.length || 0
      } folder(s) ready to restore.`,
      validated: data,
    };
  },

  async restoreBackup(validatedData, { strategy }) {
    if (strategy === "replace") {
      return bookmarksService.replaceAllAndRestore(validatedData);
    }
    return bookmarksService.mergeRestore(validatedData);
  },
};
