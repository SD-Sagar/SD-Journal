import { z } from "zod";
import { exportEnvelopeSchema } from "@/lib/utils/export-schema";

export const stickyNoteInputSchema = z.object({
  title: z.string().max(200, "Title must be 200 characters or fewer.").default(""),
  content: z.string().max(20000, "Note content is too long.").default(""),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
  bg_type: z.enum(["color", "preset_image", "custom_image"]).default("color"),
  bg_color: z.string().default("default"),
  bg_image_url: z.string().nullable().optional(),
  bg_image_public_id: z.string().nullable().optional(),
  bg_image_position: z.enum(["center", "top", "bottom"]).default("center"),
  bg_overlay_opacity: z.number().min(0).max(0.9).default(0.35),
  font_style: z
    .enum(["sans", "serif", "mono", "handwriting", "editorial"])
    .default("sans"),
  sort_order: z.number().int().default(0),
});

export const stickyNoteExportRecordSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().default(""),
  content: z.string().default(""),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
  bg_type: z.enum(["color", "preset_image", "custom_image"]).default("color"),
  bg_color: z.string().default("default"),
  bg_image_url: z.string().nullable().optional(),
  bg_image_public_id: z.string().nullable().optional(),
  bg_image_position: z.enum(["center", "top", "bottom"]).default("center"),
  bg_overlay_opacity: z.coerce.number().min(0).max(0.9).default(0.35),
  font_style: z
    .enum(["sans", "serif", "mono", "handwriting", "editorial"])
    .default("sans"),
  sort_order: z.coerce.number().int().default(0),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const stickyNotesExportSchema = exportEnvelopeSchema.extend({
  module: z.literal("sticky-notes"),
  records: z.array(stickyNoteExportRecordSchema),
});
