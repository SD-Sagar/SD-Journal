"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary/client";

/**
 * Full-screen responsive image lightbox supporting keyboard navigation,
 * mobile touch swipe, image counter (e.g. "2 / 5"), and optional management actions.
 */
export function ImageLightbox({
  open,
  onClose,
  images = [],
  initialIndex = 0,
  title,
  onAddImages,
  onReplaceImage,
  onRemoveImage,
  isMutating = false,
}) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const touchStartX = useRef(null);
  const addInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const safeIndex =
    images.length > 0
      ? Math.min(Math.max(0, currentIndex), images.length - 1)
      : 0;

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, goPrev, goNext]);

  if (!open) return null;

  const activeImage = images[safeIndex] || null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/92 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Image viewer"}
    >
      {/* Hidden file inputs for quick add/replace */}
      {onAddImages && (
        <input
          ref={addInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length) onAddImages(files);
            e.target.value = "";
          }}
        />
      )}
      {onReplaceImage && activeImage && (
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onReplaceImage(activeImage, file);
            e.target.value = "";
          }}
        />
      )}

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          {title && (
            <p className="truncate text-sm font-medium text-white/90">{title}</p>
          )}
          <p className="text-xs text-white/60">
            {images.length > 0
              ? `${safeIndex + 1} / ${images.length}`
              : "No photographs attached"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {onAddImages && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isMutating}
              onClick={() => addInputRef.current?.click()}
              className="bg-white/15 text-white hover:bg-white/25 border-0"
            >
              <ImagePlus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Photos</span>
            </Button>
          )}
          {onReplaceImage && activeImage && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isMutating}
              onClick={() => replaceInputRef.current?.click()}
              className="bg-white/15 text-white hover:bg-white/25 border-0"
            >
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Replace</span>
            </Button>
          )}
          {onRemoveImage && activeImage && (
            <Button
              size="sm"
              variant="destructive"
              disabled={isMutating}
              onClick={() => onRemoveImage(activeImage)}
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Remove</span>
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onClose}
            className="text-white hover:bg-white/15 hover:text-white"
            aria-label="Close viewer"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main Viewport */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const diff = endX - touchStartX.current;
          if (Math.abs(diff) > 45) {
            if (diff > 0) goPrev();
            else goNext();
          }
          touchStartX.current = null;
        }}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous image"
            className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 sm:left-6 cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {activeImage ? (
          <div className="flex max-h-full max-w-full flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getOptimizedCloudinaryUrl(activeImage.secure_url, {
                width: 1800,
              })}
              alt={activeImage.caption || `Attachment ${safeIndex + 1}`}
              className="max-h-[72vh] max-w-full rounded-xl object-contain shadow-2xl select-none"
            />
            {activeImage.caption && (
              <p className="max-w-xl text-center text-sm text-white/80">
                {activeImage.caption}
              </p>
            )}
          </div>
        ) : (
          <div className="text-center text-white/70">
            <p className="text-sm">No photographs left for this sentence.</p>
          </div>
        )}

        {images.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next image"
            className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 sm:right-6 cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-3">
          {images.map((img, idx) => (
            <button
              key={img.id || img.cloudinary_public_id || idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition cursor-pointer ${
                idx === safeIndex
                  ? "border-amber-400 scale-105"
                  : "border-transparent opacity-55 hover:opacity-90"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getOptimizedCloudinaryUrl(img.secure_url, {
                  width: 160,
                  height: 160,
                  crop: "fill",
                })}
                alt=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
