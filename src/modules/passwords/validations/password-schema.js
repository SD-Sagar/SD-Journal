import { z } from "zod";
import { exportEnvelopeSchema } from "@/lib/utils/export-schema";

export const generatorConfigSchema = z
  .object({
    length: z.coerce.number().int().min(4).max(128).default(16),
    includeNumbers: z.boolean().default(true),
    includeSpecial: z.boolean().default(true),
    includeLowercase: z.boolean().default(true),
    includeUppercase: z.boolean().default(true),
    onlyLowercase: z.boolean().default(false),
    onlyUppercase: z.boolean().default(false),
    customText: z.string().max(64).default(""),
    customPosition: z.enum(["first", "between", "last"]).default("between"),
  })
  .nullable()
  .optional();

export const passwordEntryInputSchema = z.object({
  title: z.string().max(200).default(""),
  username: z.string().max(200).default(""),
  password: z.string().max(500).default(""),
  website_url: z.string().max(500).default(""),
  notes: z.string().max(5000).default(""),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
  bg_type: z.enum(["color", "preset_image", "custom_image"]).default("color"),
  bg_color: z.string().default("default"),
  bg_image_url: z.string().nullable().optional(),
  bg_image_public_id: z.string().nullable().optional(),
  bg_image_position: z.enum(["center", "top", "bottom"]).default("center"),
  bg_overlay_opacity: z.number().min(0).max(0.9).default(0.35),
  generator_config: generatorConfigSchema,
});

export const passwordExportRecordSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().default(""),
  username: z.string().default(""),
  password: z.string().default(""),
  website_url: z.string().default(""),
  notes: z.string().default(""),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
  bg_type: z.enum(["color", "preset_image", "custom_image"]).default("color"),
  bg_color: z.string().default("default"),
  bg_image_url: z.string().nullable().optional(),
  bg_image_public_id: z.string().nullable().optional(),
  bg_image_position: z.enum(["center", "top", "bottom"]).default("center"),
  bg_overlay_opacity: z.coerce.number().min(0).max(0.9).default(0.35),
  generator_config: generatorConfigSchema,
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const passwordArchiveExportSchema = exportEnvelopeSchema.extend({
  module: z.literal("password-archive"),
  records: z.array(passwordExportRecordSchema),
});
