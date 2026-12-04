"use client";

import { useState } from "react";
import { Camera, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileUploadDropzone } from "@/components/shared/file-upload-dropzone";

export function SentenceAttachDialog({
  open,
  onOpenChange,
  sentenceText,
  isUploading,
  onConfirmUpload,
}) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [caption, setCaption] = useState("");

  function handleClose(nextOpen) {
    if (!nextOpen) {
      setSelectedFiles([]);
      setCaption("");
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (!selectedFiles.length) return;
    await onConfirmUpload({
      files: selectedFiles,
      captions: selectedFiles.map(() => caption.trim()),
    });
    setSelectedFiles([]);
    setCaption("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-amber-600 dark:text-sky-400" />
            Attach Photographs to Sentence
          </DialogTitle>
          <DialogDescription>
            This sentence will be softly highlighted so you can click it anytime
            to view its attached memories.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 font-serif text-sm italic text-amber-950 dark:border-sky-400/35 dark:bg-sky-500/10 dark:text-sky-50">
          &ldquo;{sentenceText}&rdquo;
        </div>

        <FileUploadDropzone
          multiple
          isUploading={isUploading}
          label="Drop or select one or multiple photos"
          hint="JPEG, PNG, WebP, GIF, AVIF up to 10 MB each"
          onFilesSelected={(files) =>
            setSelectedFiles((prev) => [...prev, ...(Array.isArray(files) ? files : [files])])
          }
        />

        {selectedFiles.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Selected ({selectedFiles.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-1 text-xs"
                >
                  <span className="max-w-[160px] truncate">{file.name}</span>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() =>
                      setSelectedFiles((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="Remove selected file"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <Label htmlFor="photo-caption" className="text-xs">
                Optional caption
              </Label>
              <Input
                id="photo-caption"
                placeholder="e.g., Sunset at Howrah Bridge"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                disabled={isUploading}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={selectedFiles.length === 0 || isUploading}
          >
            {isUploading
              ? "Uploading..."
              : `Attach ${selectedFiles.length || ""} Photo${
                  selectedFiles.length === 1 ? "" : "s"
                }`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
