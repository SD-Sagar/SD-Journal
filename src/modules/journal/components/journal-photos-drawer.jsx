"use client";

import { Camera, Link2, MapPin, Trash2, Unlink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";

/**
 * Slide-over drawer triggered by the photo counter beside the word counter.
 * Displays all photos on the current diary date, highlights orphaned photos
 * whose sentence text was edited/deleted, and lets users jump, re-link, or delete.
 */
export function JournalPhotosDrawer({
  open,
  onOpenChange,
  entryHeading,
  groups = [], // [{ sentenceId, text, pageNumber, isOrphaned, images }]
  isMutating = false,
  onOpenLightbox,
  onJumpToSentence,
  onRelinkOrphan,
  onDeleteImage,
}) {
  const totalPhotos = groups.reduce((acc, g) => acc + g.images.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="left-auto right-0 top-0 bottom-0 h-full max-h-screen w-full max-w-md translate-x-0 translate-y-0 rounded-none border-l border-border p-0 sm:rounded-l-2xl flex flex-col">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            Page Photographs ({totalPhotos})
          </DialogTitle>
          <DialogDescription>
            {entryHeading} — click any photo to open the viewer, jump to its
            sentence, or manage unlinked pictures.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No photographs attached to this entry yet. Highlight any sentence
              in your diary and click{" "}
              <strong className="text-foreground">
                Attach Photos to Sentence
              </strong>
              .
            </div>
          ) : (
            groups.map((group) => (
              <div
                key={group.sentenceId}
                className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  {group.isOrphaned ? (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                      <Unlink className="h-3.5 w-3.5 shrink-0" />
                      <span>Sentence removed from text</span>
                    </div>
                  ) : (
                    <p className="line-clamp-2 font-serif text-xs italic text-foreground">
                      &ldquo;{group.text}&rdquo;
                    </p>
                  )}

                  {group.pageNumber && !group.isOrphaned && (
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      Page {group.pageNumber}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {group.images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-card"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(group.sentenceId, idx)
                        }
                        className="h-full w-full cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getOptimizedCloudinaryUrl(img.secure_url, {
                            width: 300,
                            height: 300,
                            crop: "fill",
                          })}
                          alt={img.caption || "Diary photo"}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      </button>

                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => onDeleteImage(img)}
                        aria-label="Delete photo"
                        title="Delete photo"
                        className="absolute right-1 top-1 rounded-md bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100 hover:bg-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {group.isOrphaned ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => onRelinkOrphan(group.sentenceId)}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Link to Selected Sentence
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onJumpToSentence(group.sentenceId)}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Go to Page {group.pageNumber || 1}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
