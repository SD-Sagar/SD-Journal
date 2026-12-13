"use client";

import { useState } from "react";
import { Archive, FileJson, KeyRound } from "lucide-react";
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
import { PasswordComposer } from "@/modules/passwords/components/password-composer";
import { PasswordCard } from "@/modules/passwords/components/password-card";
import { PasswordEditorModal } from "@/modules/passwords/components/password-editor-modal";
import { usePasswords } from "@/modules/passwords/hooks/use-passwords";
import { passwordsController } from "@/modules/passwords/controllers/passwords-controller";

export function PasswordsWorkspace({ initialEntries = [] }) {
  const {
    entries,
    pinnedEntries,
    regularEntries,
    filteredEntries,
    saveState,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    refreshEntries,
    createEntry,
    updateEntryImmediate,
    updateEntryDebounced,
    togglePin,
    toggleArchive,
    deleteEntry,
  } = usePasswords(initialEntries);

  const [editingEntryId, setEditingEntryId] = useState(null);
  const [entryPendingDelete, setEntryPendingDelete] = useState(null);
  const [backupOpen, setBackupOpen] = useState(false);

  const editingEntry = entries.find((n) => n.id === editingEntryId) || null;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Password Archive
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate strong custom passwords or save credentials manually on
            customizable cards.
          </p>
        </div>

        <Button variant="outline" onClick={() => setBackupOpen(true)}>
          <FileJson className="h-4 w-4" />
          Export / Restore
        </Button>
      </div>

      {/* Quick Composer */}
      {viewMode === "active" && <PasswordComposer onCreate={createEntry} />}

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
            placeholder="Search passwords by label, username, or site..."
            className="flex-1"
          />
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="sm:w-40">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated">Recently Edited</SelectItem>
              <SelectItem value="created">Newest First</SelectItem>
              <SelectItem value="title">Label (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Password Grid */}
      {filteredEntries.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={
            searchQuery
              ? "No matching password entries"
              : viewMode === "archived"
              ? "Archive is empty"
              : "No saved passwords yet"
          }
          description={
            searchQuery
              ? "Try a different keyword."
              : viewMode === "archived"
              ? "Archived credentials will appear here when tucked away."
              : "Click 'Save or generate a new password...' above to add your first entry."
          }
        />
      ) : (
        <div className="space-y-6">
          {pinnedEntries.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pinned
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pinnedEntries.map((entry) => (
                  <PasswordCard
                    key={entry.id}
                    entry={entry}
                    onOpen={(n) => setEditingEntryId(n.id)}
                    onTogglePin={togglePin}
                    onToggleArchive={toggleArchive}
                    onChangeBackground={updateEntryImmediate}
                    onDeleteRequest={setEntryPendingDelete}
                  />
                ))}
              </div>
            </section>
          )}

          {regularEntries.length > 0 && (
            <section className="space-y-3">
              {pinnedEntries.length > 0 && (
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Others
                </h2>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {regularEntries.map((entry) => (
                  <PasswordCard
                    key={entry.id}
                    entry={entry}
                    onOpen={(n) => setEditingEntryId(n.id)}
                    onTogglePin={togglePin}
                    onToggleArchive={toggleArchive}
                    onChangeBackground={updateEntryImmediate}
                    onDeleteRequest={setEntryPendingDelete}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Password Editor Modal */}
      <PasswordEditorModal
        entry={editingEntry}
        open={Boolean(editingEntry)}
        onOpenChange={(open) => {
          if (!open) setEditingEntryId(null);
        }}
        saveState={saveState}
        onDebouncedUpdate={updateEntryDebounced}
        onImmediateUpdate={updateEntryImmediate}
        onTogglePin={togglePin}
        onToggleArchive={toggleArchive}
        onDeleteRequest={(n) => setEntryPendingDelete(n)}
      />

      {/* Soft Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(entryPendingDelete)}
        onOpenChange={(open) => {
          if (!open) setEntryPendingDelete(null);
        }}
        title="Move password entry to Recycle Bin?"
        description="This entry will stay in the Recycle Bin for 5 days before being deleted forever."
        confirmLabel="Move to Trash"
        onConfirm={async () => {
          if (entryPendingDelete) {
            if (editingEntryId === entryPendingDelete.id) {
              setEditingEntryId(null);
            }
            await deleteEntry(entryPendingDelete);
            setEntryPendingDelete(null);
          }
        }}
      />

      {/* Independent JSON Export & Restore */}
      <ExportRestoreDialog
        open={backupOpen}
        onOpenChange={setBackupOpen}
        moduleName="password-archive"
        moduleLabel="Password Archive"
        onExport={() => passwordsController.buildExportPayload()}
        onParseAndValidate={(raw) =>
          passwordsController.parseAndValidateBackup(raw)
        }
        onRestore={async (validated, opts) => {
          const result = await passwordsController.restoreBackup(
            validated,
            opts
          );
          await refreshEntries();
          return result;
        }}
      />
    </div>
  );
}
