"use client";

import { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { bookmarksController } from "@/modules/bookmarks/controllers/bookmarks-controller";

export function BookmarkFormDialog({
  open,
  onOpenChange,
  editingBookmark,
  folders = [],
  onSave,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <BookmarkFormBody
          key={`${editingBookmark?.id || "new"}-${open ? "open" : "closed"}`}
          editingBookmark={editingBookmark}
          folders={folders}
          onSave={onSave}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function BookmarkFormBody({ editingBookmark, folders, onSave, onClose }) {
  const [url, setUrl] = useState(editingBookmark?.url || "");
  const [title, setTitle] = useState(editingBookmark?.title || "");
  const [description, setDescription] = useState(
    editingBookmark?.description || ""
  );
  const [faviconUrl, setFaviconUrl] = useState(
    editingBookmark?.favicon_url || ""
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(
    editingBookmark?.thumbnail_url || ""
  );
  const [folderId, setFolderId] = useState(
    editingBookmark?.folder_id || "none"
  );
  const [tags, setTags] = useState(editingBookmark?.tags || []);
  const [tagDraft, setTagDraft] = useState("");
  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleFetchMetadata() {
    if (!url.trim()) return;
    setError("");
    setIsFetchingMeta(true);
    try {
      const meta = await bookmarksController.lookupMetadata(url);
      if (meta.title && !title.trim()) setTitle(meta.title);
      if (meta.description && !description.trim()) {
        setDescription(meta.description);
      }
      if (meta.favicon_url) setFaviconUrl(meta.favicon_url);
      if (meta.thumbnail_url && !thumbnailUrl.trim()) {
        setThumbnailUrl(meta.thumbnail_url);
      }
    } catch (err) {
      setError(err.message || "Could not fetch website info.");
    } finally {
      setIsFetchingMeta(false);
    }
  }

  function addTagFromDraft() {
    const parts = tagDraft
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (parts.length) {
      setTags((prev) => Array.from(new Set([...prev, ...parts])));
      setTagDraft("");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setIsSaving(true);
    try {
      await onSave(
        {
          url,
          title,
          description,
          favicon_url: faviconUrl || null,
          thumbnail_url: thumbnailUrl || null,
          folder_id: folderId === "none" ? null : folderId,
          is_favorite: editingBookmark?.is_favorite ?? false,
          tags,
        },
        editingBookmark?.id
      );
      onClose();
    } catch (err) {
      setError(err.message || "Failed to save bookmark.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {editingBookmark ? "Edit Bookmark" : "Save Bookmark"}
        </DialogTitle>
        <DialogDescription>
          Paste any URL to fetch its title, description, and favicon
          automatically.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="bm-url">Website URL</Label>
          <div className="flex gap-2">
            <Input
              id="bm-url"
              placeholder="https://example.com/article"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => {
                if (!editingBookmark && url.trim() && !title.trim()) {
                  handleFetchMetadata();
                }
              }}
              required
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleFetchMetadata}
              disabled={isFetchingMeta || !url.trim()}
            >
              {isFetchingMeta ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Fetch Info
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bm-title">Title</Label>
          <Input
            id="bm-title"
            placeholder="Custom bookmark title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bm-desc">Description (optional)</Label>
          <Textarea
            id="bm-desc"
            rows={2}
            placeholder="Why did you save this link?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Folder</Label>
            <Select value={folderId} onValueChange={setFolderId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose folder" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unfiled</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bm-thumb">Thumbnail URL (optional)</Label>
            <Input
              id="bm-thumb"
              placeholder="https://..."
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bm-tags">Tags</Label>
          <div className="flex gap-2">
            <Input
              id="bm-tags"
              placeholder="Add tag and press Enter (e.g. design, docs)"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTagFromDraft();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={addTagFromDraft}
            >
              Add
            </Button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="gap-1">
                  #{tag}
                  <button
                    type="button"
                    onClick={() =>
                      setTags((prev) => prev.filter((t) => t !== tag))
                    }
                    className="hover:text-destructive cursor-pointer"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving
              ? "Saving..."
              : editingBookmark
              ? "Save Changes"
              : "Save Bookmark"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
