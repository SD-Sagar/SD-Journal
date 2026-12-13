"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Palette,
  Pin,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NoteBackgroundPicker } from "@/modules/sticky-notes/components/note-background-picker";
import { getColorPreset } from "@/modules/sticky-notes/utils/note-themes";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";
import { formatRelativeTime } from "@/lib/utils/date";
import { isSafeExternalUrl } from "@/lib/utils/url";
import { cn } from "@/lib/utils/cn";

export function PasswordCard({
  entry,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onChangeBackground,
  onDeleteRequest,
}) {
  const [revealed, setRevealed] = useState(false);

  const hasImage =
    (entry.bg_type === "preset_image" || entry.bg_type === "custom_image") &&
    Boolean(entry.bg_image_url);

  const colorPreset = getColorPreset(entry.bg_color);
  const bgUrl =
    entry.bg_type === "custom_image"
      ? getOptimizedCloudinaryUrl(entry.bg_image_url, { width: 700 })
      : entry.bg_image_url;

  const positionClass =
    entry.bg_image_position === "top"
      ? "object-top"
      : entry.bg_image_position === "bottom"
      ? "object-bottom"
      : "object-center";

  const overlayOpacity = Number(entry.bg_overlay_opacity ?? 0.35);

  async function handleCopy(text, label) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Clipboard permission unavailable.");
    }
  }

  return (
    <article
      onClick={() => onOpen(entry)}
      className={cn(
        "group relative flex min-h-[184px] flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer",
        hasImage
          ? "border-black/15 text-white dark:border-white/15"
          : colorPreset.cardClass
      )}
    >
      {hasImage && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bgUrl}
            alt=""
            loading="lazy"
            className={cn(
              "pointer-events-none absolute inset-0 h-full w-full object-cover",
              positionClass
            )}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/65"
            style={{ opacity: Math.min(0.95, overlayOpacity + 0.25) }}
          />
        </>
      )}

      {/* Header + Content */}
      <div className="relative z-10 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3
              className={cn(
                "line-clamp-1 text-base font-semibold leading-snug",
                !entry.title && "opacity-65 italic font-normal"
              )}
            >
              {entry.title || "Untitled entry"}
            </h3>
            {entry.username && (
              <p
                className={cn(
                  "mt-0.5 truncate text-xs",
                  hasImage ? "text-white/80" : "opacity-75"
                )}
              >
                {entry.username}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(entry);
            }}
            aria-label={entry.is_pinned ? "Unpin entry" : "Pin entry"}
            title={entry.is_pinned ? "Unpin" : "Pin"}
            className={cn(
              "rounded-full p-1.5 transition cursor-pointer shrink-0",
              entry.is_pinned
                ? hasImage
                  ? "bg-white/25 text-amber-300 dark:text-sky-300"
                  : "bg-amber-500/20 text-amber-600 dark:bg-sky-400/20 dark:text-sky-300"
                : hasImage
                ? "opacity-0 group-hover:opacity-100 hover:bg-white/20 text-white"
                : "opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10"
            )}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Masked / Revealed Password Box */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "flex min-w-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 font-mono text-xs",
            hasImage
              ? "border-white/25 bg-black/35 text-white"
              : "border-current/15 bg-black/5 dark:bg-white/5"
          )}
        >
          <span className="min-w-0 flex-1 truncate select-all">
            {entry.password
              ? revealed
                ? entry.password
                : "•".repeat(Math.min(14, Math.max(8, entry.password.length)))
              : "No password set"}
          </span>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              title={revealed ? "Hide password" : "Reveal password"}
              aria-label={revealed ? "Hide password" : "Reveal password"}
              className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              {revealed ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleCopy(entry.password, "Password")}
              title="Copy password"
              aria-label="Copy password"
              className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {entry.notes && (
          <p
            className={cn(
              "line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed",
              hasImage ? "text-white/90" : "opacity-80"
            )}
          >
            {entry.notes}
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className="relative z-10 mt-4 flex items-center justify-between pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "text-[11px] truncate",
              hasImage ? "text-white/80" : "opacity-60"
            )}
          >
            {formatRelativeTime(entry.updated_at)}
          </span>
          {entry.website_url && isSafeExternalUrl(entry.website_url) && (
            <a
              href={entry.website_url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open website"
              className="rounded p-1 opacity-75 hover:opacity-100"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title="Change background"
                aria-label="Change background"
                className={cn(
                  "rounded-lg p-1.5 transition cursor-pointer",
                  hasImage
                    ? "hover:bg-white/20 text-white"
                    : "hover:bg-black/10 dark:hover:bg-white/10"
                )}
              >
                <Palette className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <NoteBackgroundPicker
                value={entry}
                onChange={(patch) => onChangeBackground(entry.id, patch)}
              />
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={() => onToggleArchive(entry)}
            title={entry.is_archived ? "Restore entry" : "Archive entry"}
            aria-label={entry.is_archived ? "Restore entry" : "Archive entry"}
            className={cn(
              "rounded-lg p-1.5 transition cursor-pointer",
              hasImage
                ? "hover:bg-white/20 text-white"
                : "hover:bg-black/10 dark:hover:bg-white/10"
            )}
          >
            {entry.is_archived ? (
              <ArchiveRestore className="h-3.5 w-3.5" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onDeleteRequest(entry)}
            title="Move to Recycle Bin"
            aria-label="Move to Recycle Bin"
            className={cn(
              "rounded-lg p-1.5 transition cursor-pointer",
              hasImage
                ? "hover:bg-red-500/40 text-white"
                : "hover:bg-destructive/15 hover:text-destructive"
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
