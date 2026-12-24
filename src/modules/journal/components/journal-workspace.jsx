"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileJson,
  RefreshCw,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExportRestoreDialog } from "@/components/shared/export-restore-dialog";
import { DiaryCalendarPopover } from "@/modules/journal/components/diary-calendar-popover";
import { JournalBookEditor } from "@/modules/journal/components/journal-book-editor";
import { JournalSearchDialog } from "@/modules/journal/components/journal-search-dialog";
import { useJournal } from "@/modules/journal/hooks/use-journal";
import { journalController } from "@/modules/journal/controllers/journal-controller";
import { drawingsService } from "@/modules/drawings/services/drawings-service";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";
import { addDaysToDateString, formatDiaryHeading } from "@/lib/utils/date";

export function JournalWorkspace({
  initialDate,
  initialEntry,
  initialAttachments,
  initialEntryDates,
}) {
  const router = useRouter();
  const {
    todayDate,
    midnightPromptDate,
    dismissMidnightPrompt,
    selectedDate,
    initialPageMode,
    pageJumpRequest,
    remoteSyncVersion,
    entry,
    attachments,
    attachmentsBySentence,
    entryDates,
    previousWrittenDate,
    nextWrittenDate,
    isLoadingDate,
    isSyncing,
    saveState,
    isMutatingMedia,
    isSpecial,
    switchDate,
    saveEntryImmediate,
    scheduleAutosave,
    flushPendingSave,
    toggleSpecial,
    attachImagesToSentence,
    replaceSentenceImage,
    removeSentenceImage,
    relinkSentenceGroup,
    refreshEntryDates,
    reloadCurrentDate,
  } = useJournal({
    initialDate,
    initialEntry,
    initialAttachments,
    initialEntryDates,
  });

  const [backupOpen, setBackupOpen] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isRefreshingSearch, setIsRefreshingSearch] = useState(false);
  const [drawingDates, setDrawingDates] = useState(
    () => getCachedValue("drawings:dates") ?? []
  );
  const isToday = selectedDate === todayDate;

  async function handleOpenSearch() {
    const cachedDrawings = getCachedValue("drawings:dates");
    if (Array.isArray(cachedDrawings)) {
      setDrawingDates(cachedDrawings);
    }
    setSearchOpen(true);
    setIsRefreshingSearch(true);
    try {
      const [, latestDrawings] = await Promise.all([
        refreshEntryDates(),
        drawingsService.listEntryDates().catch(() => null),
      ]);
      if (Array.isArray(latestDrawings)) {
        setDrawingDates(latestDrawings);
        setCachedValue("drawings:dates", latestDrawings);
      }
    } finally {
      setIsRefreshingSearch(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Personal Journal
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            30 lines per diary page — writing continues seamlessly onto new
            pages while preserving your date.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isSyncing}
            onClick={async () => {
              await reloadCurrentDate({ showSpinner: true });
              await refreshEntryDates();
            }}
            title="Sync latest entries across devices"
          >
            <RefreshCw
              className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">Sync</span>
          </Button>
          <Button variant="outline" onClick={() => setBackupOpen(true)}>
            <FileJson className="h-4 w-4" />
            Export / Restore
          </Button>
        </div>
      </div>

      {/* Graceful 12:00 AM Midnight Rollover Banner */}
      {midnightPromptDate && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm dark:border-sky-400/45 dark:bg-sky-500/10 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-sky-400" />
            <div>
              <p className="font-semibold text-foreground">
                Midnight passed — {formatDiaryHeading(midnightPromptDate).full}{" "}
                has started
              </p>
              <p className="text-xs text-muted-foreground">
                Your previous page is safely saved to{" "}
                {formatDiaryHeading(selectedDate).short}. Turn to today&apos;s
                page whenever you&apos;re ready.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={dismissMidnightPrompt}
            >
              Keep Writing Here
            </Button>
            <Button
              size="sm"
              onClick={() => switchDate(midnightPromptDate, { pageMode: "first" })}
            >
              Turn to Today
            </Button>
          </div>
        </div>
      )}

      {/* Date Switcher Toolbar (Top) */}
      <DateNavigationBar
        selectedDate={selectedDate}
        todayDate={todayDate}
        isToday={isToday}
        isLoadingDate={isLoadingDate}
        entryDates={entryDates}
        canToggleSpecial={Boolean(entry?.id || (entry?.word_count || 0) > 0)}
        isSpecial={isSpecial}
        onToggleSpecial={toggleSpecial}
        onOpenSearch={handleOpenSearch}
        onSelectDate={(d) => switchDate(d)}
      />

      {/* Diary Book */}
      {isLoadingDate ? (
        <Skeleton className="h-[720px] w-full rounded-3xl" />
      ) : (
        <JournalBookEditor
          key={`${selectedDate}-${restoreVersion}-${remoteSyncVersion}`}
          selectedDate={selectedDate}
          initialPageMode={initialPageMode}
          pageJumpRequest={pageJumpRequest}
          entry={entry}
          entryDates={entryDates}
          attachments={attachments}
          attachmentsBySentence={attachmentsBySentence}
          previousWrittenDate={previousWrittenDate}
          nextWrittenDate={nextWrittenDate}
          saveState={saveState}
          isMutatingMedia={isMutatingMedia}
          onScheduleAutosave={scheduleAutosave}
          onFlushAutosave={flushPendingSave}
          onSaveImmediate={saveEntryImmediate}
          onAttachImages={attachImagesToSentence}
          onReplaceImage={replaceSentenceImage}
          onRemoveImage={removeSentenceImage}
          onRelinkSentenceGroup={relinkSentenceGroup}
          onTurnToDate={(nextDate, mode) =>
            switchDate(nextDate, { pageMode: mode })
          }
        />
      )}

      {/* Date Switcher Toolbar (Bottom) */}
      <DateNavigationBar
        selectedDate={selectedDate}
        todayDate={todayDate}
        isToday={isToday}
        isLoadingDate={isLoadingDate}
        entryDates={entryDates}
        canToggleSpecial={Boolean(entry?.id || (entry?.word_count || 0) > 0)}
        isSpecial={isSpecial}
        onToggleSpecial={toggleSpecial}
        onOpenSearch={handleOpenSearch}
        onSelectDate={(d) => switchDate(d)}
      />

      {/* Unified Journal & Drawing Search Dialog */}
      <JournalSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        entries={entryDates}
        drawings={drawingDates}
        isRefreshing={isRefreshingSearch}
        onSelectItem={(item) => {
          if (item.kind === "drawing") {
            router.push(
              `/drawings?date=${item.entry_date}&page=${item.pageNumber || 1}`
            );
          } else {
            switchDate(item.entry_date, {
              blockIndex:
                typeof item.blockIndex === "number" ? item.blockIndex : null,
            });
          }
        }}
      />

      {/* Journal Export & Restore */}
      <ExportRestoreDialog
        open={backupOpen}
        onOpenChange={setBackupOpen}
        moduleName="journal"
        moduleLabel="Personal Journal"
        onExport={() => journalController.buildExportPayload()}
        onParseAndValidate={(raw) =>
          journalController.parseAndValidateBackup(raw)
        }
        onRestore={async (validated, opts) => {
          const result = await journalController.restoreBackup(validated, opts);
          await refreshEntryDates();
          await reloadCurrentDate();
          setRestoreVersion((v) => v + 1);
          return result;
        }}
      />
    </div>
  );
}

function DateNavigationBar({
  selectedDate,
  todayDate,
  isToday,
  isLoadingDate,
  entryDates,
  canToggleSpecial,
  isSpecial,
  onToggleSpecial,
  onOpenSearch,
  onSelectDate,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-2.5 py-2 shadow-xs sm:px-3 sm:py-2.5">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="px-2 sm:px-3 text-xs sm:text-sm"
          onClick={() => onSelectDate(addDaysToDateString(selectedDate, -1))}
          disabled={isLoadingDate}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sm:hidden">Prev Day</span>
          <span className="hidden sm:inline">Previous Day</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="px-2 sm:px-3 text-xs sm:text-sm"
          onClick={() => onSelectDate(addDaysToDateString(selectedDate, 1))}
          disabled={isLoadingDate}
        >
          <span className="sm:hidden">Next Day</span>
          <span className="hidden sm:inline">Next Day</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {!isToday && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectDate(todayDate)}
            disabled={isLoadingDate}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Today
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenSearch}
          title="Search entries & special days"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search</span>
        </Button>
        {canToggleSpecial && (
          <Button
            variant={isSpecial ? "default" : "outline"}
            size="sm"
            onClick={onToggleSpecial}
            title={isSpecial ? "Remove from Special Days" : "Mark as Special Day"}
            className={
              isSpecial ? "bg-amber-500 text-white hover:bg-amber-600" : ""
            }
          >
            <Star className={`h-3.5 w-3.5 ${isSpecial ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">
              {isSpecial ? "Special" : "Mark Special"}
            </span>
          </Button>
        )}
        <DiaryCalendarPopover
          selectedDate={selectedDate}
          entryDates={entryDates}
          onSelectDate={onSelectDate}
        />
      </div>
    </div>
  );
}
