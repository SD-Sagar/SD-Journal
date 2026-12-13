import { z } from "zod";
import { exportEnvelopeSchema } from "@/lib/utils/export-schema";

export const drawingBaseImageSchema = z
  .object({
    secure_url: z.string().url(),
    cloudinary_public_id: z.string().nullable().optional(),
    width: z.number().nullable().optional(),
    height: z.number().nullable().optional(),
  })
  .nullable()
  .optional();

export const drawingPageSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  mood: z.string().default("none"),
  bgColor: z.string().default("default"),
  baseImage: drawingBaseImageSchema,
  elements: z.array(z.record(z.string(), z.any())).default([]),
});

export const drawingEntryExportRecordSchema = z.object({
  id: z.string().uuid().optional(),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pages: z.array(drawingPageSchema).default([]),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const drawingAssetExportSchema = z.object({
  id: z.string().uuid().optional(),
  entry_date: z.string().nullable().optional(),
  title: z.string().default(""),
  cloudinary_public_id: z.string().min(1),
  secure_url: z.string().url(),
  width: z.number().nullable().optional(),
  height: z.number().nullable().optional(),
  format: z.string().nullable().optional(),
  bytes: z.number().nullable().optional(),
  created_at: z.string().optional(),
});

export const drawingArchiveExportSchema = exportEnvelopeSchema.extend({
  module: z.literal("drawing-archive"),
  config: z
    .object({
      savedAssets: z.array(drawingAssetExportSchema).default([]),
    })
    .optional(),
  records: z.array(drawingEntryExportRecordSchema),
});
