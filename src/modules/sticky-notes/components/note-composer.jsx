"use client";

import { useState } from "react";
import { Palette, Pin, Plus, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  JOURNAL_FONT_OPTIONS,
  STICKY_NOTE_FONT_CLASSES,
} from "@/lib/utils/fonts";
import { cn } from "@/lib/utils/cn";

const DEFAULT_DRAFT = {
  title: "",
  content: "",
  is_pinned: false,
  is_archived: false,
  bg_type: "color",
  bg_color: "default",
  bg_image_url: null,
  bg_image_public_id: null,
  bg_image_position: "center",
  bg_overlay_opacity: 0.35,
  font_style: "sans",
};

export function NoteComposer({ onCreate }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(DEFAULT_DRAFT);
  const [isSaving, setIsSaving] = useState(false);

  const hasImage =
    (draft.bg_type === "preset_image" || draft.bg_type === "custom_image") &&
    Boolean(draft.bg_image_url);
  const colorPreset = getColorPreset(draft.bg_color);

  async function handleSave() {
    if (!draft.title.trim() && !draft.content.trim()) {
      setExpanded(false);
      return;
    }
    setIsSaving(true);
    const created = await onCreate(draft);
    setIsSaving(false);
    if (created) {
      setDraft(DEFAULT_DRAFT);
      setExpanded(false);
    }
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="mx-auto flex w-full max-w-2xl items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm text-muted-foreground shadow-xs transition hover:border-ring/60 hover:shadow-sm cursor-text"
      >
        <span>Take a quick note...</span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
          <Plus className="h-3.5 w-3.5" />
          New Note
        </span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border p-4 shadow-md transition-colors",
        hasImage ? "border-black/20 text-white" : colorPreset.cardClass
      )}
    >
      {hasImage && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={draft.bg_image_url}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-black"
            style={{ opacity: Number(draft.bg_overlay_opacity ?? 0.35) + 0.15 }}
          />
        </>
      )}

      <div className="relative z-10 space-y-3">
        <div className="flex items-center gap-2">
          <Input
            placeholder="Title"
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            className={cn(
              "border-0 bg-transparent px-0 text-base font-semibold shadow-none focus-visible:ring-0",
              hasImage && "text-white placeholder:text-white/65"
            )}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() =>
              setDraft((d) => ({ ...d, is_pinned: !d.is_pinned }))
            }
            className={cn(
              draft.is_pinned && "text-amber-500",
              hasImage && "hover:bg-white/20 text-white"
            )}
            title={draft.is_pinned ? "Unpin" : "Pin note"}
          >
            <Pin className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              setDraft(DEFAULT_DRAFT);
              setExpanded(false);
            }}
            className={cn(hasImage && "hover:bg-white/20 text-white")}
            title="Discard"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <Textarea
          placeholder="Write your note..."
          rows={3}
          autoFocus
          value={draft.content}
          onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
          className={cn(
            "resize-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0",
            STICKY_NOTE_FONT_CLASSES[draft.font_style || "sans"],
            hasImage && "text-white placeholder:text-white/65"
          )}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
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
                  value={draft}
                  onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
                />
              </PopoverContent>
            </Popover>

            <Select
              value={draft.font_style || "sans"}
              onValueChange={(val) =>
                setDraft((d) => ({ ...d, font_style: val }))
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
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={hasImage ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setDraft(DEFAULT_DRAFT);
                setExpanded(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={handleSave}
            >
              {isSaving ? "Saving..." : "Save Note"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
