"use client";

import { useState } from "react";
import { Check, Image as ImageIcon, Palette, Upload } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileUploadDropzone } from "@/components/shared/file-upload-dropzone";
import {
  BUILTIN_NOTE_BACKGROUNDS,
  NOTE_COLOR_PRESETS,
} from "@/modules/sticky-notes/utils/note-themes";
import { uploadImageToCloudinary } from "@/lib/cloudinary/client";
import { cn } from "@/lib/utils/cn";

export function NoteBackgroundPicker({ value, onChange }) {
  const [isUploading, setIsUploading] = useState(false);

  const activeTab =
    value.bg_type === "custom_image"
      ? "custom"
      : value.bg_type === "preset_image"
      ? "artwork"
      : "colors";

  async function handleUpload(file) {
    try {
      setIsUploading(true);
      const asset = await uploadImageToCloudinary(file, {
        scope: "sticky-notes",
      });
      onChange({
        bg_type: "custom_image",
        bg_image_url: asset.secure_url,
        bg_image_public_id: asset.cloudinary_public_id,
        bg_image_position: value.bg_image_position || "center",
        bg_overlay_opacity: value.bg_overlay_opacity ?? 0.45,
      });
      toast.success("Background image uploaded");
    } catch (err) {
      toast.error(err.message || "Failed to upload background image.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Tabs defaultValue={activeTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="colors" className="gap-1.5 text-xs">
            <Palette className="h-3.5 w-3.5" />
            Colors
          </TabsTrigger>
          <TabsTrigger value="artwork" className="gap-1.5 text-xs">
            <ImageIcon className="h-3.5 w-3.5" />
            Artwork
          </TabsTrigger>
          <TabsTrigger value="custom" className="gap-1.5 text-xs">
            <Upload className="h-3.5 w-3.5" />
            Upload
          </TabsTrigger>
        </TabsList>

        <TabsContent value="colors">
          <div className="grid grid-cols-4 gap-2 pt-1">
            {NOTE_COLOR_PRESETS.map((preset) => {
              const selected =
                value.bg_type === "color" && value.bg_color === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      bg_type: "color",
                      bg_color: preset.id,
                      bg_image_url: null,
                      bg_image_public_id: null,
                    })
                  }
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[11px] transition cursor-pointer",
                    selected
                      ? "border-primary ring-1 ring-primary"
                      : "border-border hover:bg-muted/60"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border",
                      preset.swatch
                    )}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="artwork">
          <div className="grid grid-cols-3 gap-2 pt-1">
            {BUILTIN_NOTE_BACKGROUNDS.map((art) => {
              const selected =
                value.bg_type === "preset_image" &&
                value.bg_image_url === art.url;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      bg_type: "preset_image",
                      bg_image_url: art.url,
                      bg_image_public_id: null,
                      bg_overlay_opacity: art.isDarkArtwork ? 0.45 : 0.25,
                    })
                  }
                  className={cn(
                    "group relative h-16 overflow-hidden rounded-lg border text-left transition cursor-pointer",
                    selected
                      ? "border-primary ring-2 ring-primary"
                      : "border-border hover:opacity-90"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={art.url}
                    alt={art.label}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white truncate">
                    {art.label}
                  </span>
                </button>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="custom" className="space-y-3 pt-1">
          <FileUploadDropzone
            label="Upload custom note background"
            hint="Stored securely on Cloudinary (up to 10 MB)"
            isUploading={isUploading}
            onFilesSelected={handleUpload}
          />
        </TabsContent>
      </Tabs>

      {(value.bg_type === "preset_image" || value.bg_type === "custom_image") && (
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">Image Position</span>
            <div className="flex gap-1">
              {["top", "center", "bottom"].map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onChange({ bg_image_position: pos })}
                  className={cn(
                    "rounded-md px-2 py-1 capitalize transition cursor-pointer",
                    (value.bg_image_position || "center") === pos
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">
                Readability Overlay
              </span>
              <span className="text-muted-foreground">
                {Math.round((Number(value.bg_overlay_opacity ?? 0.35)) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="0.85"
              step="0.05"
              value={value.bg_overlay_opacity ?? 0.35}
              onChange={(e) =>
                onChange({ bg_overlay_opacity: parseFloat(e.target.value) })
              }
              className="w-full accent-primary cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
