import { z } from "zod";
import { exportEnvelopeSchema } from "@/lib/utils/export-schema";
import { isSafeExternalUrl, ensureHttpProtocol } from "@/lib/utils/url";

export const bookmarkInputSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "URL is required.")
    .transform((v) => ensureHttpProtocol(v))
    .refine((v) => isSafeExternalUrl(v), "Please enter a valid http/https URL."),
  title: z.string().trim().min(1, "Title is required.").max(250),
  description: z.string().max(1000).default(""),
  favicon_url: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  folder_id: z.string().uuid().nullable().optional(),
  is_favorite: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(40)).default([]),
});

export const folderInputSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required.").max(60),
  color: z.string().default("#6366f1"),
});

export const bookmarkExportRecordSchema = z.object({
  id: z.string().uuid().optional(),
  url: z.string().min(1),
  normalized_url: z.string().optional(),
  title: z.string().min(1),
  description: z.string().default(""),
  favicon_url: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  folder_name: z.string().nullable().optional(),
  is_favorite: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  created_at: z.string().optional(),
});

export const bookmarksExportSchema = exportEnvelopeSchema.extend({
  module: z.literal("bookmarks"),
  config: z
    .object({
      folders: z
        .array(
          z.object({
            name: z.string(),
            color: z.string().default("#6366f1"),
          })
        )
        .default([]),
    })
    .optional(),
  records: z.array(bookmarkExportRecordSchema),
});
