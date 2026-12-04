"use client";

import { useState } from "react";
import { Archive, FileJson, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ExportRestoreDialog } from "@/components/shared/export-restore-dialog";
import { NoteComposer } from "@/modules/sticky-notes/components/note-composer";
import { NoteCard } from "@/modules/sticky-notes/components/note-card";
import { NoteEditorModal } from "@/modules/sticky-notes/components/note-editor-modal";
import { useStickyNotes } from "@/modules/sticky-notes/hooks/use-sticky-notes";
import { stickyNotesController } from "@/modules/sticky-notes/controllers/sticky-notes-controller";

export function StickyNotesWorkspace({ initialNotes = [] }) {
  const {
    notes,
    pinnedNotes,
    regularNotes,
    filteredNotes,
    saveState,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    refreshNotes,
    createNote,
    updateNoteImmediate,
    updateNoteDebounced,
    togglePin,
    toggleArchive,
    deleteNote,
  } = useStickyNotes(initialNotes);

  const [editingNoteId, setEditingNoteId] = useState(null);
  const [notePendingDelete, setNotePendingDelete] = useState(null);
  const [backupOpen, setBackupOpen] = useState(false);

  const editingNote = notes.find((n) => n.id === editingNoteId) || null;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Sticky Notes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Capture ideas on colorful cards, built-in artwork, or your own
            uploaded backgrounds.
          </p>
        </div>

        <Button variant="outline" onClick={() => setBackupOpen(true)}>
          <FileJson className="h-4 w-4" />
          Export / Restore
        </Button>
      </div>

      {/* Quick Composer */}
      {viewMode === "active" && <NoteComposer onCreate={createNote} />}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={viewMode} onValueChange={setViewMode}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived" className="gap-1.5">
              <Archive className="h-3.5 w-3.5" />
              Archived
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-1 flex-col gap-2 sm:max-w-md sm:flex-row sm:items-center">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search notes..."
            className="flex-1"
          />
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="sm:w-40">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated">Recently Edited</SelectItem>
              <SelectItem value="created">Newest First</SelectItem>
              <SelectItem value="title">Title (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title={
            searchQuery
              ? "No matching notes"
              : viewMode === "archived"
              ? "Archive is empty"
              : "No sticky notes yet"
          }
          description={
            searchQuery
              ? "Try a different search keyword."
              : viewMode === "archived"
              ? "Archived notes will appear here when you tuck them away."
              : "Click 'Take a quick note...' above to create your first note."
          }
        />
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pinned
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pinnedNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onOpen={(n) => setEditingNoteId(n.id)}
                    onTogglePin={togglePin}
                    onToggleArchive={toggleArchive}
                    onChangeBackground={updateNoteImmediate}
                    onDeleteRequest={setNotePendingDelete}
                  />
                ))}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section className="space-y-3">
              {pinnedNotes.length > 0 && (
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Others
                </h2>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {regularNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onOpen={(n) => setEditingNoteId(n.id)}
                    onTogglePin={togglePin}
                    onToggleArchive={toggleArchive}
                    onChangeBackground={updateNoteImmediate}
                    onDeleteRequest={setNotePendingDelete}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Note Editor Modal */}
      <NoteEditorModal
        note={editingNote}
        open={Boolean(editingNote)}
        onOpenChange={(open) => {
          if (!open) setEditingNoteId(null);
        }}
        saveState={saveState}
        onDebouncedUpdate={updateNoteDebounced}
        onImmediateUpdate={updateNoteImmediate}
        onTogglePin={togglePin}
        onToggleArchive={toggleArchive}
        onDeleteRequest={(n) => setNotePendingDelete(n)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(notePendingDelete)}
        onOpenChange={(open) => {
          if (!open) setNotePendingDelete(null);
        }}
        title="Move sticky note to Recycle Bin?"
        description="This note will move to the Recycle Bin for 5 days before being deleted forever."
        confirmLabel="Move to Trash"
        onConfirm={async () => {
          if (notePendingDelete) {
            if (editingNoteId === notePendingDelete.id) {
              setEditingNoteId(null);
            }
            await deleteNote(notePendingDelete);
            setNotePendingDelete(null);
          }
        }}
      />

      {/* Export & Restore */}
      <ExportRestoreDialog
        open={backupOpen}
        onOpenChange={setBackupOpen}
        moduleName="sticky-notes"
        moduleLabel="Sticky Notes"
        onExport={() => stickyNotesController.buildExportPayload()}
        onParseAndValidate={(raw) =>
          stickyNotesController.parseAndValidateBackup(raw)
        }
        onRestore={async (validated, opts) => {
          const result = await stickyNotesController.restoreBackup(
            validated,
            opts
          );
          await refreshNotes();
          return result;
        }}
      />
    </div>
  );
}
