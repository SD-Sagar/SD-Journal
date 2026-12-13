"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  Pin,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NoteBackgroundPicker } from "@/modules/sticky-notes/components/note-background-picker";
import { getColorPreset } from "@/modules/sticky-notes/utils/note-themes";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";
import { PasswordGeneratorControls } from "@/modules/passwords/components/password-generator-controls";
import { cn } from "@/lib/utils/cn";

export function PasswordEditorModal({
  entry,
  open,
  onOpenChange,
  saveState,
  onDebouncedUpdate,
  onImmediateUpdate,
  onTogglePin,
  onToggleArchive,
  onDeleteRequest,
}) {
  const [revealed, setRevealed] = useState(true);

  if (!entry) return null;

  const hasImage =
    (entry.bg_type === "preset_image" || entry.bg_type === "custom_image") &&
    Boolean(entry.bg_image_url);
  const colorPreset = getColorPreset(entry.bg_color);
  const bgUrl =
    entry.bg_type === "custom_image"
      ? getOptimizedCloudinaryUrl(entry.bg_image_url, { width: 1200 })
      : entry.bg_image_url;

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
          {entry.title || "Edit Password Entry"}
        </DialogTitle>

        <div className="relative p-4 sm:p-6">
          {hasImage && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bgUrl}
                alt=""
                className={cn(
                  "pointer-events-none absolute inset-0 h-full w-full object-cover",
                  entry.bg_image_position === "top"
                    ? "object-top"
                    : entry.bg_image_position === "bottom"
                    ? "object-bottom"
                    : "object-center"
                )}
              />
              <div
                className="pointer-events-none absolute inset-0 bg-black"
                style={{
                  opacity: Math.min(
                    0.9,
                    Number(entry.bg_overlay_opacity ?? 0.35) + 0.2
                  ),
                }}
              />
            </>
          )}

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Input
                value={entry.title || ""}
                placeholder="Label / Service name"
                onChange={(e) =>
                  onDebouncedUpdate(entry.id, { title: e.target.value })
                }
                className={cn(
                  "border-0 bg-transparent px-0 text-xl font-semibold shadow-none focus-visible:ring-0",
                  hasImage && "text-white placeholder:text-white/60"
                )}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onTogglePin(entry)}
                className={cn(
                  entry.is_pinned && "text-amber-500 dark:text-sky-300",
                  hasImage && "hover:bg-white/20 text-white"
                )}
                title={entry.is_pinned ? "Unpin" : "Pin"}
              >
                <Pin className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Input
                value={entry.username || ""}
                placeholder="Username / Email"
                onChange={(e) =>
                  onDebouncedUpdate(entry.id, { username: e.target.value })
                }
                className={cn(
                  "h-9 bg-background/80 text-xs text-foreground",
                  hasImage && "bg-black/40 text-white placeholder:text-white/60"
                )}
              />
              <Input
                value={entry.website_url || ""}
                placeholder="Website URL (optional)"
                onChange={(e) =>
                  onDebouncedUpdate(entry.id, { website_url: e.target.value })
                }
                className={cn(
                  "h-9 bg-background/80 text-xs text-foreground",
                  hasImage && "bg-black/40 text-white placeholder:text-white/60"
                )}
              />
            </div>

            <div className="relative">
              <Input
                type={revealed ? "text" : "password"}
                value={entry.password || ""}
                placeholder="Password"
                onChange={(e) =>
                  onDebouncedUpdate(entry.id, { password: e.target.value })
                }
                className={cn(
                  "h-10 pr-20 font-mono text-sm bg-background/85 text-foreground",
                  hasImage && "bg-black/45 text-white placeholder:text-white/60"
                )}
              />
              <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setRevealed((v) => !v)}
                  className="rounded p-1.5 opacity-75 hover:opacity-100 cursor-pointer"
                  aria-label={revealed ? "Hide password" : "Reveal password"}
                >
                  {revealed ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!entry.password) return;
                    await navigator.clipboard.writeText(entry.password);
                    toast.success("Password copied");
                  }}
                  className="rounded p-1.5 opacity-75 hover:opacity-100 cursor-pointer"
                  aria-label="Copy password"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <PasswordGeneratorControls
              config={entry.generator_config}
              hasImage={hasImage}
              onConfigChange={(nextConfig) =>
                onDebouncedUpdate(entry.id, { generator_config: nextConfig })
              }
              onGenerated={(generated, usedConfig) =>
                onImmediateUpdate(entry.id, {
                  password: generated,
                  generator_config: usedConfig,
                })
              }
            />

            <Textarea
              value={entry.notes || ""}
              placeholder="Extra notes or recovery hints..."
              rows={3}
              onChange={(e) =>
                onDebouncedUpdate(entry.id, { notes: e.target.value })
              }
              className={cn(
                "resize-y border-0 bg-transparent px-0 text-sm leading-relaxed shadow-none focus-visible:ring-0",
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
                      value={entry}
                      onChange={(patch) => onImmediateUpdate(entry.id, patch)}
                    />
                  </PopoverContent>
                </Popover>

                <Button
                  type="button"
                  variant={hasImage ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => {
                    onToggleArchive(entry);
                    onOpenChange(false);
                  }}
                >
                  {entry.is_archived ? (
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
                  onClick={() => onDeleteRequest(entry)}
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
