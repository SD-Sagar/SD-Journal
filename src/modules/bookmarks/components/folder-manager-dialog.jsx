"use client";

import { useState } from "react";
import { FolderPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

const FOLDER_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#f43f5e",
  "#8b5cf6",
];

export function FolderManagerDialog({
  open,
  onOpenChange,
  folders = [],
  onCreateFolder,
  onDeleteFolder,
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    try {
      await onCreateFolder({ name, color });
      setName("");
    } catch (err) {
      toast.error(err.message || "Failed to create folder.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Folders</DialogTitle>
          <DialogDescription>
            Organize saved bookmarks into clean folders. Deleting a folder moves
            its bookmarks to Unfiled.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="New folder name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Button type="submit" disabled={isSubmitting}>
              <FolderPlus className="h-4 w-4" />
              Add
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Color:</span>
            {FOLDER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  "h-5 w-5 rounded-full transition cursor-pointer",
                  color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-card"
                )}
                style={{ backgroundColor: c }}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
        </form>

        <div className="max-h-60 space-y-2 overflow-y-auto pt-2">
          {folders.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No folders created yet.
            </p>
          ) : (
            folders.map((folder) => (
              <div
                key={folder.id}
                className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: folder.color || "#6366f1" }}
                  />
                  <span className="truncate text-sm font-medium">
                    {folder.name}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onDeleteFolder(folder.id)}
                  aria-label={`Delete folder ${folder.name}`}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
