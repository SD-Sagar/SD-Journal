"use client";

import { useState } from "react";
import {
  ExternalLink,
  Folder,
  Globe,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils/date";
import { getDomainFromUrl, isSafeExternalUrl } from "@/lib/utils/url";
import { cn } from "@/lib/utils/cn";

export function BookmarkCard({
  bookmark,
  folder,
  onToggleFavorite,
  onEdit,
  onDeleteRequest,
  onTagClick,
}) {
  const [faviconError, setFaviconError] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  const safeHref = isSafeExternalUrl(bookmark.url) ? bookmark.url : "#";
  const domain = getDomainFromUrl(bookmark.url);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all hover:border-ring/60 hover:shadow-md">
      {bookmark.thumbnail_url && !thumbError && (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="block h-36 w-full overflow-hidden border-b border-border bg-muted"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bookmark.thumbnail_url}
            alt=""
            loading="lazy"
            onError={() => setThumbError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </a>
      )}

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2.5">
          {/* Site Header */}
          <div className="flex items-start justify-between gap-2">
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 flex-1 items-start gap-2.5"
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/50">
                {bookmark.favicon_url && !faviconError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={bookmark.favicon_url}
                    alt=""
                    loading="lazy"
                    onError={() => setFaviconError(true)}
                    className="h-4 w-4 object-contain"
                  />
                ) : (
                  <Globe className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:underline">
                  {bookmark.title}
                </h3>
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <span className="truncate">{domain}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                </p>
              </div>
            </a>

            <button
              type="button"
              onClick={() => onToggleFavorite(bookmark)}
              aria-label={
                bookmark.is_favorite
                  ? "Remove from favorites"
                  : "Add to favorites"
              }
              className={cn(
                "rounded-lg p-1.5 transition cursor-pointer",
                bookmark.is_favorite
                  ? "text-amber-500 dark:text-sky-400"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Star
                className="h-4 w-4"
                fill={bookmark.is_favorite ? "currentColor" : "none"}
              />
            </button>
          </div>

          {bookmark.description && (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {bookmark.description}
            </p>
          )}

          {/* Folder & Tags */}
          {(folder || (bookmark.tags && bookmark.tags.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {folder && (
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <Folder
                    className="h-3 w-3"
                    style={{ color: folder.color || "#6366f1" }}
                  />
                  {folder.name}
                </Badge>
              )}
              {(bookmark.tags || []).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick(tag)}
                  className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground transition hover:bg-accent cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
          <span>Saved {formatRelativeTime(bookmark.created_at)}</span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(bookmark)}
              className="rounded-md p-1.5 hover:bg-accent hover:text-foreground cursor-pointer"
              aria-label="Edit bookmark"
              title="Edit"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteRequest(bookmark)}
              className="rounded-md p-1.5 hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              aria-label="Delete bookmark"
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
