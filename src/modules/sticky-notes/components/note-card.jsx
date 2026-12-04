"use client";

import { Archive, ArchiveRestore, Palette, Pin, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NoteBackgroundPicker } from "@/modules/sticky-notes/components/note-background-picker";
import { getColorPreset } from "@/modules/sticky-notes/utils/note-themes";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";
import { formatRelativeTime } from "@/lib/utils/date";
import { STICKY_NOTE_FONT_CLASSES } from "@/lib/utils/fonts";
import { cn } from "@/lib/utils/cn";

export function NoteCard({
  note,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onChangeBackground,
  onDeleteRequest,
}) {
  const hasImage =
    (note.bg_type === "preset_image" || note.bg_type === "custom_image") &&
    Boolean(note.bg_image_url);

  const colorPreset = getColorPreset(note.bg_color);
  const bgUrl =
    note.bg_type === "custom_image"
      ? getOptimizedCloudinaryUrl(note.bg_image_url, { width: 700 })
      : note.bg_image_url;

  const positionClass =
    note.bg_image_position === "top"
      ? "object-top"
      : note.bg_image_position === "bottom"
      ? "object-bottom"
      : "object-center";

  const overlayOpacity = Number(note.bg_overlay_opacity ?? 0.35);

  return (
    <article
      onClick={() => onOpen(note)}
      className={cn(
        "group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer",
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

      {/* Top Row: Title + Pin */}
      <div
        className={cn(
          "relative z-10 space-y-2",
          STICKY_NOTE_FONT_CLASSES[note.font_style || "sans"]
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h3
            className={cn(
              "line-clamp-2 text-base font-semibold leading-snug",
              !note.title && "opacity-65 italic font-normal"
            )}
          >
            {note.title || "Untitled note"}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(note);
            }}
            aria-label={note.is_pinned ? "Unpin note" : "Pin note"}
            title={note.is_pinned ? "Unpin" : "Pin"}
            className={cn(
              "rounded-full p-1.5 transition cursor-pointer shrink-0",
              note.is_pinned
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

        <p
          className={cn(
            "line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed",
            hasImage ? "text-white/95 drop-shadow-xs" : "opacity-85"
          )}
        >
          {note.content || "No content"}
        </p>
      </div>

      {/* Footer Actions */}
      <div
        className="relative z-10 mt-4 flex items-center justify-between pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className={cn(
            "text-[11px]",
            hasImage ? "text-white/80" : "opacity-60"
          )}
        >
          {formatRelativeTime(note.updated_at)}
        </span>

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
                value={note}
                onChange={(patch) => onChangeBackground(note.id, patch)}
              />
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={() => onToggleArchive(note)}
            title={note.is_archived ? "Restore note" : "Archive note"}
            aria-label={note.is_archived ? "Restore note" : "Archive note"}
            className={cn(
              "rounded-lg p-1.5 transition cursor-pointer",
              hasImage
                ? "hover:bg-white/20 text-white"
                : "hover:bg-black/10 dark:hover:bg-white/10"
            )}
          >
            {note.is_archived ? (
              <ArchiveRestore className="h-3.5 w-3.5" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onDeleteRequest(note)}
            title="Delete note"
            aria-label="Delete note"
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
