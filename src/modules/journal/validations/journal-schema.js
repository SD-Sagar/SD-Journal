import { z } from "zod";
import { exportEnvelopeSchema } from "@/lib/utils/export-schema";

export const journalAttachmentExportSchema = z.object({
  id: z.string().uuid().optional(),
  sentence_id: z.string().uuid(),
  cloudinary_public_id: z.string().min(1),
  secure_url: z.string().url(),
  width: z.number().nullable().optional(),
  height: z.number().nullable().optional(),
  format: z.string().nullable().optional(),
  bytes: z.number().nullable().optional(),
  caption: z.string().default(""),
  sort_order: z.coerce.number().int().default(0),
});

export const journalEntryExportRecordSchema = z.object({
  id: z.string().uuid().optional(),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().default(""),
  content_json: z.record(z.string(), z.any()),
  content_text: z.string().default(""),
  mood: z.string().nullable().optional(),
  word_count: z.coerce.number().int().default(0),
  attachments: z.array(journalAttachmentExportSchema).default([]),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const journalExportSchema = exportEnvelopeSchema.extend({
  module: z.literal("journal"),
  records: z.array(journalEntryExportRecordSchema),
});
