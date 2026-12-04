"use client";

import {
  Archive,
  ArchiveRestore,
  Check,
  Loader2,
  Palette,
  Pin,
  Trash2,
  Type,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NoteBackgroundPicker } from "@/modules/sticky-notes/components/note-background-picker";
import { getColorPreset } from "@/modules/sticky-notes/utils/note-themes";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";
import {
  JOURNAL_FONT_OPTIONS,
  STICKY_NOTE_FONT_CLASSES,
} from "@/lib/utils/fonts";
import { cn } from "@/lib/utils/cn";

export function NoteEditorModal({
  note,
  open,
  onOpenChange,
  saveState,
  onDebouncedUpdate,
  onImmediateUpdate,
  onTogglePin,
  onToggleArchive,
  onDeleteRequest,
}) {
  if (!note) return null;

  const hasImage =
    (note.bg_type === "preset_image" || note.bg_type === "custom_image") &&
    Boolean(note.bg_image_url);
  const colorPreset = getColorPreset(note.bg_color);
  const bgUrl =
    note.bg_type === "custom_image"
      ? getOptimizedCloudinaryUrl(note.bg_image_url, { width: 1200 })
      : note.bg_image_url;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        className={cn(
          "max-w-xl overflow-hidden p-0",
          hasImage ? "border-black/20 text-white" : colorPreset.cardClass
        )}
      >
        <DialogTitle className="sr-only">
          {note.title || "Edit Sticky Note"}
        </DialogTitle>

        <div className="relative p-6">
          {hasImage && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bgUrl}
                alt=""
                className={cn(
                  "pointer-events-none absolute inset-0 h-full w-full object-cover",
                  note.bg_image_position === "top"
                    ? "object-top"
                    : note.bg_image_position === "bottom"
                    ? "object-bottom"
                    : "object-center"
                )}
              />
              <div
                className="pointer-events-none absolute inset-0 bg-black"
                style={{
                  opacity: Math.min(
                    0.9,
                    Number(note.bg_overlay_opacity ?? 0.35) + 0.2
                  ),
                }}
              />
            </>
          )}

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Input
                value={note.title || ""}
                placeholder="Note title"
                onChange={(e) =>
                  onDebouncedUpdate(note.id, { title: e.target.value })
                }
                className={cn(
                  "border-0 bg-transparent px-0 text-xl font-semibold shadow-none focus-visible:ring-0",
                  STICKY_NOTE_FONT_CLASSES[note.font_style || "sans"],
                  hasImage && "text-white placeholder:text-white/60"
                )}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onTogglePin(note)}
                className={cn(
                  note.is_pinned && "text-amber-500",
                  hasImage && "hover:bg-white/20 text-white"
                )}
                title={note.is_pinned ? "Unpin" : "Pin"}
              >
                <Pin className="h-4 w-4" />
              </Button>
            </div>

            <Textarea
              value={note.content || ""}
              placeholder="Write your thoughts..."
              rows={9}
              onChange={(e) =>
                onDebouncedUpdate(note.id, { content: e.target.value })
              }
              className={cn(
                "min-h-[210px] resize-y border-0 bg-transparent px-0 text-sm leading-relaxed shadow-none focus-visible:ring-0",
                STICKY_NOTE_FONT_CLASSES[note.font_style || "sans"],
                hasImage && "text-white placeholder:text-white/60"
              )}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-current/15 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant={hasImage ? "secondary" : "ghost"}
                      size="sm"
                    >
                      <Palette className="h-4 w-4" />
                      Background
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80" align="start">
                    <NoteBackgroundPicker
                      value={note}
                      onChange={(patch) => onImmediateUpdate(note.id, patch)}
                    />
                  </PopoverContent>
                </Popover>

                <Select
                  value={note.font_style || "sans"}
                  onValueChange={(val) =>
                    onImmediateUpdate(note.id, { font_style: val })
                  }
                >
                  <SelectTrigger className="h-8 w-32 bg-background/70 text-xs text-foreground">
                    <Type className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {JOURNAL_FONT_OPTIONS.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant={hasImage ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => {
                    onToggleArchive(note);
                    onOpenChange(false);
                  }}
                >
                  {note.is_archived ? (
                    <>
                      <ArchiveRestore className="h-4 w-4" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="h-4 w-4" />
                      Archive
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant={hasImage ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => onDeleteRequest(note)}
                  className={cn(!hasImage && "hover:text-destructive")}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-xs",
                    hasImage ? "text-white/80" : "text-muted-foreground"
                  )}
                >
                  {saveState === "saving" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Saved
                    </>
                  )}
                </span>

                <Button
                  type="button"
                  size="sm"
                  variant={hasImage ? "secondary" : "default"}
                  onClick={() => onOpenChange(false)}
                >
                  Done
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
