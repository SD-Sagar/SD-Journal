"use client";

import { useState } from "react";
import { Cloud, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileUploadDropzone } from "@/components/shared/file-upload-dropzone";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";
import { formatRelativeTime } from "@/lib/utils/date";

/**
 * Gallery & Device Image Loader strictly scoped to the Drawing Archive.
 * Only displays paintings saved from the Drawing Archive (`drawing_assets`).
 * Loading an image sets it as a flat paint base layer (like MS Paint).
 */
export function DrawingCloudinaryModal({
  open,
  onOpenChange,
  savedAssets = [],
  isMutating = false,
  onSelectCloudAsset,
  onUploadDeviceFile,
  onDeleteCloudAsset,
}) {
  const [activeTab, setActiveTab] = useState("cloud");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Load Painting or Image onto Canvas
          </DialogTitle>
          <DialogDescription>
            Loaded images act as a flat paint layer (just like MS Paint) so you
            can draw, paint over, and add new shapes or text on top.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="cloud" className="gap-1.5">
              <Cloud className="h-3.5 w-3.5" />
              Saved Paintings ({savedAssets.length})
            </TabsTrigger>
            <TabsTrigger value="device" className="gap-1.5">
              <Upload className="h-3.5 w-3.5" />
              From Device
            </TabsTrigger>
          </TabsList>

          <TabsContent value="cloud" className="mt-4">
            {savedAssets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No paintings saved to Cloudinary from Drawing Archive yet. Use{" "}
                <strong className="text-foreground">Save to Cloud</strong> on
                any canvas to store paintings here.
              </div>
            ) : (
              <div className="grid max-h-[52vh] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                {savedAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="group overflow-hidden rounded-xl border border-border bg-card shadow-xs transition hover:border-ring"
                  >
                    <div className="relative h-36 w-full overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getOptimizedCloudinaryUrl(asset.secure_url, {
                          width: 500,
                          height: 350,
                          crop: "limit",
                        })}
                        alt={asset.title || "Saved painting"}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          {asset.title || "Untitled Painting"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {asset.entry_date || formatRelativeTime(asset.created_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-7 px-2.5 text-xs"
                          disabled={isMutating}
                          onClick={() => {
                            onSelectCloudAsset(asset);
                            onOpenChange(false);
                          }}
                        >
                          Load
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          disabled={isMutating}
                          onClick={() => onDeleteCloudAsset(asset)}
                          title="Move painting to Recycle Bin"
                          aria-label="Move painting to Recycle Bin"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="device" className="mt-4">
            <FileUploadDropzone
              label="Choose an image from your device"
              hint="Uploads to your Drawing Archive folder and loads onto the canvas"
              isUploading={isMutating}
              onFilesSelected={async (file) => {
                const ok = await onUploadDeviceFile(file);
                if (ok) onOpenChange(false);
              }}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
