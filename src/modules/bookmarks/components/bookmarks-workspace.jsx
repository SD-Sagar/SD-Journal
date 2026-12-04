"use client";

import { useState } from "react";
import {
  Bookmark,
  FileJson,
  FolderCog,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ExportRestoreDialog } from "@/components/shared/export-restore-dialog";
import { BookmarkCard } from "@/modules/bookmarks/components/bookmark-card";
import { BookmarkFormDialog } from "@/modules/bookmarks/components/bookmark-form-dialog";
import { FolderManagerDialog } from "@/modules/bookmarks/components/folder-manager-dialog";
import { useBookmarks } from "@/modules/bookmarks/hooks/use-bookmarks";
import { bookmarksController } from "@/modules/bookmarks/controllers/bookmarks-controller";
import { cn } from "@/lib/utils/cn";

export function BookmarksWorkspace({
  initialBookmarks = [],
  initialFolders = [],
}) {
  const {
    folders,
    allTags,
    filteredBookmarks,
    searchQuery,
    setSearchQuery,
    selectedFolderId,
    setSelectedFolderId,
    selectedTag,
    setSelectedTag,
    sortBy,
    setSortBy,
    refreshAll,
    createBookmark,
    updateBookmark,
    toggleFavorite,
    deleteBookmark,
    createFolder,
    deleteFolder,
  } = useBookmarks({ initialBookmarks, initialFolders });

  const [formOpen, setFormOpen] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [bookmarkPendingDelete, setBookmarkPendingDelete] = useState(null);
  const [backupOpen, setBackupOpen] = useState(false);

  const folderMap = new Map(folders.map((f) => [f.id, f]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Bookmark Saver
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Save useful websites with rich previews, folders, tags, and
            duplicate protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setFolderModalOpen(true)}>
            <FolderCog className="h-4 w-4" />
            Folders
          </Button>
          <Button variant="outline" onClick={() => setBackupOpen(true)}>
            <FileJson className="h-4 w-4" />
            Export / Restore
          </Button>
          <Button
            onClick={() => {
              setEditingBookmark(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Bookmark
          </Button>
        </div>
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search bookmarks by title, URL, description, or tag..."
          className="flex-1 sm:max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2">
          {allTags.length > 0 && (
            <Select value={selectedTag} onValueChange={setSelectedTag}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All tags" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tags</SelectItem>
                {allTags.map((tag) => (
                  <SelectItem key={tag} value={tag}>
                    #{tag}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Recently Saved</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="title">Title (A–Z)</SelectItem>
              <SelectItem value="favorites">Favorites First</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Folder Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <FolderPill
          active={selectedFolderId === "all"}
          onClick={() => setSelectedFolderId("all")}
          label="All Bookmarks"
        />
        <FolderPill
          active={selectedFolderId === "unfiled"}
          onClick={() => setSelectedFolderId("unfiled")}
          label="Unfiled"
        />
        {folders.map((folder) => (
          <FolderPill
            key={folder.id}
            active={selectedFolderId === folder.id}
            onClick={() => setSelectedFolderId(folder.id)}
            label={folder.name}
            color={folder.color}
          />
        ))}
      </div>

      {/* Bookmarks Grid */}
      {filteredBookmarks.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={
            searchQuery || selectedFolderId !== "all" || selectedTag !== "all"
              ? "No matching bookmarks"
              : "No bookmarks saved yet"
          }
          description={
            searchQuery || selectedFolderId !== "all" || selectedTag !== "all"
              ? "Try clearing your search or switching folders/tags."
              : "Save your favorite articles, tools, and references in one organized place."
          }
          action={
            <Button
              onClick={() => {
                setEditingBookmark(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Save First Bookmark
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBookmarks.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              folder={bm.folder_id ? folderMap.get(bm.folder_id) : null}
              onToggleFavorite={toggleFavorite}
              onEdit={(target) => {
                setEditingBookmark(target);
                setFormOpen(true);
              }}
              onDeleteRequest={setBookmarkPendingDelete}
              onTagClick={(tag) =>
                setSelectedTag((prev) => (prev === tag ? "all" : tag))
              }
            />
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <BookmarkFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingBookmark={editingBookmark}
        folders={folders}
        onSave={async (values, existingId) => {
          if (existingId) {
            await updateBookmark(existingId, values);
          } else {
            await createBookmark(values);
          }
        }}
      />

      {/* Folder Manager */}
      <FolderManagerDialog
        open={folderModalOpen}
        onOpenChange={setFolderModalOpen}
        folders={folders}
        onCreateFolder={createFolder}
        onDeleteFolder={deleteFolder}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(bookmarkPendingDelete)}
        onOpenChange={(open) => {
          if (!open) setBookmarkPendingDelete(null);
        }}
        title="Move bookmark to Recycle Bin?"
        description={`Move "${
          bookmarkPendingDelete?.title || "this bookmark"
        }" to the Recycle Bin? You can restore it within 5 days.`}
        confirmLabel="Move to Trash"
        onConfirm={async () => {
          if (bookmarkPendingDelete) {
            await deleteBookmark(bookmarkPendingDelete);
            setBookmarkPendingDelete(null);
          }
        }}
      />

      {/* Export & Restore */}
      <ExportRestoreDialog
        open={backupOpen}
        onOpenChange={setBackupOpen}
        moduleName="bookmarks"
        moduleLabel="Bookmark Saver"
        onExport={() => bookmarksController.buildExportPayload()}
        onParseAndValidate={(raw) =>
          bookmarksController.parseAndValidateBackup(raw)
        }
        onRestore={async (validated, opts) => {
          const result = await bookmarksController.restoreBackup(
            validated,
            opts
          );
          await refreshAll();
          return result;
        }}
      />
    </div>
  );
}

function FolderPill({ active, onClick, label, color }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-xs"
          : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {color && (
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
      <span>{label}</span>
    </button>
  );
}
