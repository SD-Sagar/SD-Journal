"use client";

import { useState } from "react";
import {
  Bookmark,
  Clock,
  Folder,
  KeyRound,
  Paintbrush,
  RotateCcw,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useRecycleBin } from "@/modules/recycle-bin/hooks/use-recycle-bin";
import { getRemainingRetention } from "@/modules/recycle-bin/services/recycle-bin-service";

const KIND_META = {
  note: {
    label: "Sticky Note",
    icon: StickyNote,
  },
  bookmark: {
    label: "Bookmark URL",
    icon: Bookmark,
  },
  folder: {
    label: "Folder",
    icon: Folder,
  },
  password: {
    label: "Password",
    icon: KeyRound,
  },
  drawing: {
    label: "Saved Painting",
    icon: Paintbrush,
  },
};

export function RecycleBinWorkspace({ initialItems = [] }) {
  const {
    items,
    filteredItems,
    filterKind,
    setFilterKind,
    isMutating,
    restoreItem,
    deleteForever,
    emptyBin,
  } = useRecycleBin(initialItems);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Recycle Bin
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Deleted notes, bookmark URLs, folders, passwords, and saved
            paintings stay here for <strong>5 days</strong> before being removed
            forever.
          </p>
        </div>

        {items.length > 0 && (
          <Button
            variant="destructive"
            disabled={isMutating}
            onClick={() => setConfirmEmptyOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Empty Recycle Bin
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <Tabs value={filterKind} onValueChange={setFilterKind}>
        <TabsList>
          <TabsTrigger value="all">All ({items.length})</TabsTrigger>
          <TabsTrigger value="note">
            Notes ({items.filter((i) => i.kind === "note").length})
          </TabsTrigger>
          <TabsTrigger value="bookmark">
            URLs ({items.filter((i) => i.kind === "bookmark").length})
          </TabsTrigger>
          <TabsTrigger value="folder">
            Folders ({items.filter((i) => i.kind === "folder").length})
          </TabsTrigger>
          <TabsTrigger value="password">
            Passwords ({items.filter((i) => i.kind === "password").length})
          </TabsTrigger>
          <TabsTrigger value="drawing">
            Paintings ({items.filter((i) => i.kind === "drawing").length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* List */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Recycle Bin is empty"
          description="Deleted sticky notes, bookmark URLs, and folders will appear here for 5 days."
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const meta = KIND_META[item.kind] || KIND_META.note;
            const Icon = meta.icon;
            const remaining = getRemainingRetention(item.deleted_at);

            return (
              <div
                key={item.uid}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">
                        {item.title}
                      </h3>
                      <Badge variant="outline" className="text-[11px]">
                        {meta.label}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="gap-1 text-[11px]"
                      >
                        <Clock className="h-3 w-3" />
                        {remaining}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isMutating}
                    onClick={() => restoreItem(item)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={isMutating}
                    onClick={() => setPendingDelete(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Now
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Permanent single delete confirm */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete permanently?"
        description={`"${
          pendingDelete?.title || "This item"
        }" will be erased forever and cannot be restored.`}
        confirmLabel="Delete Forever"
        isLoading={isMutating}
        onConfirm={async () => {
          if (pendingDelete) {
            await deleteForever(pendingDelete);
            setPendingDelete(null);
          }
        }}
      />

      {/* Empty all confirm */}
      <ConfirmDialog
        open={confirmEmptyOpen}
        onOpenChange={setConfirmEmptyOpen}
        title="Empty Recycle Bin?"
        description={`All ${items.length} item(s) in the Recycle Bin will be permanently erased immediately.`}
        confirmLabel="Empty All"
        isLoading={isMutating}
        onConfirm={async () => {
          await emptyBin();
          setConfirmEmptyOpen(false);
        }}
      />
    </div>
  );
}
