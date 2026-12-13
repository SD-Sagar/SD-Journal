"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, Palette, Pin, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NoteBackgroundPicker } from "@/modules/sticky-notes/components/note-background-picker";
import { getColorPreset } from "@/modules/sticky-notes/utils/note-themes";
import { PasswordGeneratorControls } from "@/modules/passwords/components/password-generator-controls";
import { DEFAULT_GENERATOR_CONFIG } from "@/modules/passwords/utils/password-generator";
import { cn } from "@/lib/utils/cn";

const DEFAULT_DRAFT = {
  title: "",
  username: "",
  password: "",
  website_url: "",
  notes: "",
  is_pinned: false,
  is_archived: false,
  bg_type: "color",
  bg_color: "default",
  bg_image_url: null,
  bg_image_public_id: null,
  bg_image_position: "center",
  bg_overlay_opacity: 0.35,
  generator_config: DEFAULT_GENERATOR_CONFIG,
};

export function PasswordComposer({ onCreate }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(DEFAULT_DRAFT);
  const [showPassword, setShowPassword] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const hasImage =
    (draft.bg_type === "preset_image" || draft.bg_type === "custom_image") &&
    Boolean(draft.bg_image_url);
  const colorPreset = getColorPreset(draft.bg_color);

  async function handleSave() {
    if (
      !draft.title.trim() &&
      !draft.password.trim() &&
      !draft.username.trim()
    ) {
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
        <span className="inline-flex items-center gap-2">
          <KeyRound className="h-4 w-4 opacity-70" />
          <span>Save or generate a new password...</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
          <Plus className="h-3.5 w-3.5" />
          New Password
        </span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border p-3.5 sm:p-4 shadow-md transition-colors",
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
            placeholder="Label / Service (e.g. GitHub, Gmail)"
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            autoFocus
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
              draft.is_pinned && "text-amber-500 dark:text-sky-300",
              hasImage && "hover:bg-white/20 text-white"
            )}
            title={draft.is_pinned ? "Unpin" : "Pin entry"}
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            placeholder="Username or email (optional)"
            value={draft.username}
            onChange={(e) =>
              setDraft((d) => ({ ...d, username: e.target.value }))
            }
            className={cn(
              "h-9 bg-background/70 text-xs text-foreground",
              hasImage && "bg-black/35 text-white placeholder:text-white/60"
            )}
          />
          <Input
            placeholder="Website URL (optional)"
            value={draft.website_url}
            onChange={(e) =>
              setDraft((d) => ({ ...d, website_url: e.target.value }))
            }
            className={cn(
              "h-9 bg-background/70 text-xs text-foreground",
              hasImage && "bg-black/35 text-white placeholder:text-white/60"
            )}
          />
        </div>

        {/* Password Input (Manual or Generated) */}
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            placeholder="Type password manually or generate below..."
            value={draft.password}
            onChange={(e) =>
              setDraft((d) => ({ ...d, password: e.target.value }))
            }
            className={cn(
              "h-10 pr-20 font-mono text-sm bg-background/85 text-foreground",
              hasImage && "bg-black/45 text-white placeholder:text-white/65"
            )}
          />
          <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="rounded p-1.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!draft.password) return;
                await navigator.clipboard.writeText(draft.password);
                toast.success("Password copied");
              }}
              className="rounded p-1.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Copy password"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Generator Controls (replaces font dropdown) */}
        <PasswordGeneratorControls
          config={draft.generator_config}
          hasImage={hasImage}
          onConfigChange={(nextConfig) =>
            setDraft((d) => ({ ...d, generator_config: nextConfig }))
          }
          onGenerated={(generated, usedConfig) =>
            setDraft((d) => ({
              ...d,
              password: generated,
              generator_config: usedConfig,
            }))
          }
        />

        <Textarea
          placeholder="Extra notes or recovery hints (optional)..."
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
          className={cn(
            "resize-none border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0",
            hasImage && "text-white placeholder:text-white/65"
          )}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
              {isSaving ? "Saving..." : "Save Password"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
