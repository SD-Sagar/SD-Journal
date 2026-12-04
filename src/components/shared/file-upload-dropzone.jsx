"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Upload } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { validateImageFile } from "@/lib/cloudinary/client";

export function FileUploadDropzone({
  onFilesSelected,
  multiple = false,
  disabled = false,
  isUploading = false,
  label = "Upload image",
  hint = "JPEG, PNG, WebP, GIF or AVIF up to 10 MB",
  className,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");

  function handleFiles(fileList) {
    setError("");
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const validFiles = [];
    for (const file of files) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setError(check.error);
        return;
      }
      validFiles.push(file);
    }

    onFilesSelected(multiple ? validFiles : validFiles[0]);
  }

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple={multiple}
        disabled={disabled || isUploading}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && !isUploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled && !isUploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!disabled && !isUploading) {
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-5 text-center transition-colors cursor-pointer hover:bg-muted/70",
          isDragging && "border-ring bg-accent/60",
          (disabled || isUploading) && "cursor-not-allowed opacity-60"
        )}
      >
        {isUploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-card border border-border shadow-xs">
            {multiple ? (
              <ImagePlus className="h-5 w-5 text-muted-foreground" />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        )}
        <div className="text-sm font-medium text-foreground">
          {isUploading ? "Uploading to Cloudinary..." : label}
        </div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
    </div>
  );
}
