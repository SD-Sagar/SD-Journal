import { z } from "zod";

export const EXPORT_APP_NAME = "SD-Journal";
export const EXPORT_FORMAT_VERSION = "1.0.0";

export const exportEnvelopeSchema = z.object({
  application: z.literal(EXPORT_APP_NAME),
  module: z.enum([
    "sticky-notes",
    "journal",
    "bookmarks",
    "password-archive",
    "drawing-archive",
  ]),
  version: z.string().min(1),
  exportedAt: z.string().min(1),
  metadata: z.record(z.string(), z.any()).optional(),
  config: z.record(z.string(), z.any()).optional(),
  records: z.array(z.any()),
});

/**
 * Triggers a browser download of a structured JSON backup without reloading.
 */
export function downloadJsonFile(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
