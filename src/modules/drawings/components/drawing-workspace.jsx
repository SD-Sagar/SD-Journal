"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Download,
  FileDown,
  FileJson,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExportRestoreDialog } from "@/components/shared/export-restore-dialog";
import { DiaryCalendarPopover } from "@/modules/journal/components/diary-calendar-popover";
import { JournalSearchDialog } from "@/modules/journal/components/journal-search-dialog";
import { journalService } from "@/modules/journal/services/journal-service";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";
import { useDrawings } from "@/modules/drawings/hooks/use-drawings";
import { drawingsController } from "@/modules/drawings/controllers/drawings-controller";
import { DrawingCanvas } from "@/modules/drawings/components/drawing-canvas";
import { DrawingCloudinaryModal } from "@/modules/drawings/components/drawing-cloudinary-modal";
import { DrawingPdfDialog } from "@/modules/drawings/components/drawing-pdf-dialog";
import {
  createBlankDrawingPage,
  exportDrawingPageToBlob,
  isDrawingEntryEmpty,
  isDrawingPageEmpty,
} from "@/modules/drawings/utils/drawing-engine";
import { addDaysToDateString, formatDiaryHeading } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

const emptySubscribe = () => () => {};

const MOOD_OPTIONS = [
  { value: "none", label: "No mood tag" },
  { value: "Calm", label: "Calm" },
  { value: "Grateful", label: "Grateful" },
  { value: "Joyful", label: "Joyful" },
  { value: "Inspired", label: "Inspired" },
  { value: "Hopeful", label: "Hopeful" },
  { value: "Excited", label: "Excited" },
  { value: "Reflective", label: "Reflective" },
  { value: "Tired", label: "Tired" },
  { value: "Sad", label: "Sad" },
  { value: "Angry", label: "Angry" },
  { value: "Annoying", label: "Annoying" },
  { value: "Anxious", label: "Anxious" },
];

export function DrawingWorkspace({
  initialDate,
  initialPage = 0,
  initialEntry,
  initialEntryDates,
  initialAssets,
}) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = mounted && resolvedTheme === "dark";

  const {
    todayDate,
    midnightPromptDate,
    dismissMidnightPrompt,
    selectedDate,
    entryMeta,
    isSpecial,
    pages,
    entryDates,
    savedAssets,
    previousWrittenDate,
    nextWrittenDate,
    isLoadingDate,
    saveState,
    isMutatingMedia,
    switchDate,
    updatePages,
    flushPendingSave,
    toggleSpecial,
    savePaintingToCloudinary,
    uploadDeviceBaseImage,
    deleteSavedAsset,
    refreshEntryDates,
    reloadCurrentDate,
  } = useDrawings({
    initialDate,
    initialEntry,
    initialEntryDates,
    initialAssets,
  });

  const [pageIndex, setPageIndex] = useState(initialPage);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isRefreshingSearch, setIsRefreshingSearch] = useState(false);
  const [journalDates, setJournalDates] = useState(
    () => getCachedValue("journal:dates") ?? []
  );

  const safePages = pages.length > 0 ? pages : [createBlankDrawingPage()];
  const safePageIndex = Math.min(pageIndex, safePages.length - 1);
  const currentPage = safePages[safePageIndex];
  const isToday = selectedDate === todayDate;
  const heading = formatDiaryHeading(selectedDate);
  const entryEmpty = isDrawingEntryEmpty(safePages);
  const pageHasVisualContent =
    (currentPage?.elements?.length || 0) > 0 ||
    Boolean(currentPage?.baseImage?.secure_url);

  async function handleSelectDate(
    nextDate,
    { targetLastPage = false, targetPageIndex = 0 } = {}
  ) {
    await switchDate(nextDate);
    if (targetLastPage) {
      const loaded = await drawingsController.loadDate(nextDate).catch(() => null);
      const count = loaded?.pages?.length || 1;
      setPageIndex(Math.max(0, count - 1));
    } else {
      setPageIndex(Math.max(0, targetPageIndex));
    }
  }

  async function handleOpenSearch() {
    const cachedJournal = getCachedValue("journal:dates");
    if (Array.isArray(cachedJournal)) {
      setJournalDates(cachedJournal);
    }
    setSearchOpen(true);
    setIsRefreshingSearch(true);
    try {
      const [, latestJournal] = await Promise.all([
        refreshEntryDates(),
        journalService.listEntryDates().catch(() => null),
      ]);
      if (Array.isArray(latestJournal)) {
        setJournalDates(latestJournal);
        setCachedValue("journal:dates", latestJournal);
      }
    } finally {
      setIsRefreshingSearch(false);
    }
  }

  function handlePageChange(nextPageObj, { immediate = false } = {}) {
    updatePages(
      (prev) =>
        prev.map((p, idx) => (idx === safePageIndex ? nextPageObj : p)),
      { immediate }
    );
  }

  function handleAddPage() {
    const newPage = createBlankDrawingPage();
    const nextPages = [...safePages, newPage];
    updatePages(nextPages, { immediate: true });
    setPageIndex(nextPages.length - 1);
  }

  function handleDeletePage() {
    if (safePages.length <= 1) {
      // Reset single page to blank; useDrawings auto-deletes empty Supabase row
      const blank = createBlankDrawingPage();
      updatePages([blank], { immediate: true });
      setPageIndex(0);
      setRestoreVersion((v) => v + 1);
      toast.success("Drawing cleared — empty date frees Supabase storage.");
      return;
    }

    const nextPages = safePages.filter((_, idx) => idx !== safePageIndex);
    const nextIdx = Math.min(safePageIndex, nextPages.length - 1);
    updatePages(nextPages, { immediate: true });
    setPageIndex(nextIdx);
    toast.success("Page removed.");
  }

  async function handlePrevPage() {
    if (safePageIndex > 0) {
      setPageIndex(safePageIndex - 1);
      return;
    }
    if (previousWrittenDate) {
      await handleSelectDate(previousWrittenDate, { targetLastPage: true });
    }
  }

  async function handleNextPage() {
    if (safePageIndex < safePages.length - 1) {
      setPageIndex(safePageIndex + 1);
      return;
    }
    if (nextWrittenDate) {
      await handleSelectDate(nextWrittenDate, { targetLastPage: false });
    }
  }

  async function handleManualSync() {
    setIsSyncing(true);
    try {
      await flushPendingSave();
      await Promise.all([reloadCurrentDate(), refreshEntryDates()]);
      setRestoreVersion((v) => v + 1);
      toast.success("Drawing Archive synced");
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleSaveToCloud() {
    if (!pageHasVisualContent) {
      toast.info("Draw something or load an image before saving to Cloudinary.");
      return;
    }
    setIsExportingImage(true);
    try {
      const blob = await exportDrawingPageToBlob(currentPage, { isDark });
      const title =
        currentPage.title?.trim() ||
        `Painting ${selectedDate} P${safePageIndex + 1}`;
      await savePaintingToCloudinary({ blob, title });
    } catch (err) {
      toast.error(err.message || "Could not rasterize drawing.");
    } finally {
      setIsExportingImage(false);
    }
  }

  async function handleDownloadPng() {
    setIsExportingImage(true);
    try {
      const blob = await exportDrawingPageToBlob(currentPage, { isDark });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sd-journal-drawing-${selectedDate}-p${safePageIndex + 1}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("PNG downloaded");
    } catch (err) {
      toast.error(err.message || "Failed to export PNG.");
    } finally {
      setIsExportingImage(false);
    }
  }

  function handleSelectCloudAsset(asset) {
    handlePageChange(
      {
        ...currentPage,
        title: currentPage.title || asset.title || "",
        baseImage: {
          secure_url: asset.secure_url,
          cloudinary_public_id: asset.cloudinary_public_id,
          width: asset.width || null,
          height: asset.height || null,
        },
        elements: [],
      },
      { immediate: true }
    );
    setRestoreVersion((v) => v + 1);
    toast.success("Loaded saved painting onto canvas (Paint Mode).");
  }

  async function handleUploadDeviceFile(file) {
    const uploaded = await uploadDeviceBaseImage(file);
    if (!uploaded) return false;

    handlePageChange(
      {
        ...currentPage,
        baseImage: uploaded,
        elements: [],
      },
      { immediate: true }
    );
    setRestoreVersion((v) => v + 1);
    return true;
  }

  function handleDetachBaseImage() {
    const nextPage = {
      ...currentPage,
      baseImage: null,
    };
    handlePageChange(nextPage, { immediate: true });
    if (isDrawingPageEmpty(nextPage)) {
      toast.info("Base image removed — page is now blank.");
    } else {
      toast.info("Base image detached — vector layers kept editable.");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Drawing Archive
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vector studio &amp; paint canvas — editable pages save to your date,
            or save flattened paintings to Cloudinary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isSyncing}
            onClick={handleManualSync}
            title="Sync drawings across devices"
          >
            <RefreshCw
              className={cn("h-4 w-4", isSyncing && "animate-spin")}
            />
            <span className="hidden sm:inline">Sync</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isMutatingMedia || isExportingImage}
            onClick={() => setCloudModalOpen(true)}
          >
            <ImagePlus className="h-4 w-4" />
            <span>Load Image</span>
          </Button>
          <Button
            size="sm"
            disabled={isMutatingMedia || isExportingImage || !pageHasVisualContent}
            onClick={handleSaveToCloud}
          >
            {isMutatingMedia || isExportingImage ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="h-4 w-4" />
            )}
            <span>Save to Cloud</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isExportingImage}
            onClick={handleDownloadPng}
            title="Download current canvas as PNG"
          >
            <Download className="h-4 w-4" />
            <span className="hidden md:inline">PNG</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPdfOpen(true)}
            title="Export PDF"
          >
            <FileDown className="h-4 w-4" />
            <span className="hidden md:inline">PDF</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBackupOpen(true)}
          >
            <FileJson className="h-4 w-4" />
            <span className="hidden sm:inline">Export / Restore</span>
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
                Your drawing is safely saved to{" "}
                {formatDiaryHeading(selectedDate).short}. Turn to today&apos;s
                blank canvas whenever you&apos;re ready.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="ghost" onClick={dismissMidnightPrompt}>
              Keep Drawing Here
            </Button>
            <Button
              size="sm"
              onClick={() => handleSelectDate(midnightPromptDate)}
            >
              Turn to Today
            </Button>
          </div>
        </div>
      )}

      {/* Top Date Switcher */}
      <DateNavigationBar
        selectedDate={selectedDate}
        todayDate={todayDate}
        isToday={isToday}
        isLoadingDate={isLoadingDate}
        entryDates={entryDates}
        canToggleSpecial={Boolean(entryMeta?.id || !entryEmpty)}
        isSpecial={isSpecial}
        onToggleSpecial={toggleSpecial}
        onOpenSearch={handleOpenSearch}
        onSelectDate={(d) => handleSelectDate(d)}
      />

      {/* Drawing Book Card (No Ruled Lines) */}
      {isLoadingDate ? (
        <Skeleton className="h-[680px] w-full rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          {/* Page Header: Date, Mode, Mood, Save Status, Title */}
          <div className="space-y-3 border-b border-border/80 bg-muted/20 px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {heading.weekday} &bull; {heading.year}
                </p>
                <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                  {heading.monthDay}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Save State Badge */}
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    saveState === "saving" && "border-amber-500/50 text-amber-600 dark:text-sky-300",
                    saveState === "saved" && "border-emerald-500/50 text-emerald-600 dark:text-sky-400",
                    saveState === "error" && "border-destructive text-destructive"
                  )}
                >
                  {saveState === "saving"
                    ? "Saving…"
                    : saveState === "saved"
                    ? "Saved"
                    : saveState === "error"
                    ? "Save Error"
                    : entryEmpty
                    ? "Blank (0 KB)"
                    : "Ready"}
                </Badge>

                {/* Paint vs Editable Vector Indicator */}
                {currentPage.baseImage?.secure_url ? (
                  <div className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-sky-400/40 dark:bg-sky-500/10 dark:text-sky-300">
                    <Layers className="h-3 w-3" />
                    <span>Paint Layer</span>
                    <button
                      type="button"
                      onClick={handleDetachBaseImage}
                      className="ml-1 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                      title="Remove loaded base image"
                      aria-label="Remove loaded base image"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    Editable Vector
                  </Badge>
                )}

                {/* Per-Page Mood Tag */}
                <Select
                  value={currentPage.mood || "none"}
                  onValueChange={(val) =>
                    handlePageChange({ ...currentPage, mood: val })
                  }
                >
                  <SelectTrigger className="h-8 w-[145px] text-xs">
                    <SelectValue placeholder="Mood" />
                  </SelectTrigger>
                  <SelectContent>
                    {MOOD_OPTIONS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Per-Page Title */}
            <div className="flex items-center gap-2">
              <Input
                value={currentPage.title || ""}
                onChange={(e) =>
                  handlePageChange({ ...currentPage, title: e.target.value })
                }
                placeholder="Give this drawing page a title (optional)..."
                maxLength={140}
                className="h-9 border-dashed bg-background/60 text-sm font-medium"
              />
            </div>

            {/* Top Page Switcher */}
            <PageNavigationRow
              safePageIndex={safePageIndex}
              totalPages={safePages.length}
              hasPrevTarget={safePageIndex > 0 || Boolean(previousWrittenDate)}
              hasNextTarget={
                safePageIndex < safePages.length - 1 || Boolean(nextWrittenDate)
              }
              prevLabel={
                safePageIndex === 0 && previousWrittenDate
                  ? `Prev (${previousWrittenDate.slice(5)})`
                  : "Prev Page"
              }
              nextLabel={
                safePageIndex === safePages.length - 1 && nextWrittenDate
                  ? `Next (${nextWrittenDate.slice(5)})`
                  : "Next Page"
              }
              onPrev={handlePrevPage}
              onNext={handleNextPage}
              onAddPage={handleAddPage}
              onDeletePage={handleDeletePage}
            />
          </div>

          {/* Interactive SVG Canvas (No Ruled Lines) */}
          <div className="p-3 sm:p-5">
            <DrawingCanvas
              key={`${selectedDate}-${currentPage.id}-${restoreVersion}`}
              page={currentPage}
              isDark={isDark}
              onChangePage={(updated) => handlePageChange(updated)}
            />
          </div>

          {/* Bottom Page Switcher */}
          <div className="border-t border-border/80 bg-muted/20 px-4 py-3 sm:px-6">
            <PageNavigationRow
              safePageIndex={safePageIndex}
              totalPages={safePages.length}
              hasPrevTarget={safePageIndex > 0 || Boolean(previousWrittenDate)}
              hasNextTarget={
                safePageIndex < safePages.length - 1 || Boolean(nextWrittenDate)
              }
              prevLabel={
                safePageIndex === 0 && previousWrittenDate
                  ? `Prev (${previousWrittenDate.slice(5)})`
                  : "Prev Page"
              }
              nextLabel={
                safePageIndex === safePages.length - 1 && nextWrittenDate
                  ? `Next (${nextWrittenDate.slice(5)})`
                  : "Next Page"
              }
              onPrev={handlePrevPage}
              onNext={handleNextPage}
              onAddPage={handleAddPage}
              onDeletePage={handleDeletePage}
            />
          </div>
        </div>
      )}

      {/* Bottom Date Switcher */}
      <DateNavigationBar
        selectedDate={selectedDate}
        todayDate={todayDate}
        isToday={isToday}
        isLoadingDate={isLoadingDate}
        entryDates={entryDates}
        canToggleSpecial={Boolean(entryMeta?.id || !entryEmpty)}
        isSpecial={isSpecial}
        onToggleSpecial={toggleSpecial}
        onOpenSearch={handleOpenSearch}
        onSelectDate={(d) => handleSelectDate(d)}
      />

      {/* Unified Journal & Drawing Search Dialog */}
      <JournalSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        entries={journalDates}
        drawings={entryDates}
        isRefreshing={isRefreshingSearch}
        onSelectItem={(item) => {
          if (item.kind === "drawing") {
            handleSelectDate(item.entry_date, {
              targetPageIndex: item.pageIndex ?? 0,
            });
          } else {
            const blockQuery =
              typeof item.blockIndex === "number" && item.blockIndex >= 0
                ? `&block=${item.blockIndex}`
                : "";
            router.push(`/journal?date=${item.entry_date}${blockQuery}`);
          }
        }}
      />

      {/* Load Cloudinary Painting / Device Image Modal */}
      <DrawingCloudinaryModal
        open={cloudModalOpen}
        onOpenChange={setCloudModalOpen}
        savedAssets={savedAssets}
        isMutating={isMutatingMedia}
        onSelectCloudAsset={handleSelectCloudAsset}
        onUploadDeviceFile={handleUploadDeviceFile}
        onDeleteCloudAsset={deleteSavedAsset}
      />

      {/* Export PDF Dialog */}
      <DrawingPdfDialog
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        currentDate={selectedDate}
        currentPageIndex={safePageIndex}
        currentPages={safePages}
        entryDates={entryDates}
        isDark={isDark}
      />

      {/* JSON Export & Restore Dialog */}
      <ExportRestoreDialog
        open={backupOpen}
        onOpenChange={setBackupOpen}
        moduleName="drawing-archive"
        moduleLabel="Drawing Archive"
        onExport={() => drawingsController.buildExportPayload()}
        onParseAndValidate={(raw) =>
          drawingsController.parseAndValidateBackup(raw)
        }
        onRestore={async (validated, opts) => {
          const result = await drawingsController.restoreBackup(
            validated,
            opts
          );
          await Promise.all([
            refreshEntryDates(),
            reloadCurrentDate(),
          ]);
          setPageIndex(0);
          setRestoreVersion((v) => v + 1);
          return result;
        }}
      />
    </div>
  );
}

function PageNavigationRow({
  safePageIndex,
  totalPages,
  hasPrevTarget,
  hasNextTarget,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  onAddPage,
  onDeletePage,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!hasPrevTarget}
          onClick={onPrev}
          className="h-8 px-2 text-xs"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>{prevLabel}</span>
        </Button>

        <span className="px-2 text-xs font-medium text-muted-foreground">
          Page {safePageIndex + 1} of {totalPages}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!hasNextTarget}
          onClick={onNext}
          className="h-8 px-2 text-xs"
        >
          <span>{nextLabel}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAddPage}
          className="h-8 px-2.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Page</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDeletePage}
          className="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          title={
            totalPages > 1
              ? "Delete this drawing page"
              : "Clear page completely & free Supabase storage"
          }
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {totalPages > 1 ? "Delete Page" : "Reset Page"}
          </span>
        </Button>
      </div>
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
          title="Search drawings, journal entries & special days"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search</span>
        </Button>
        {canToggleSpecial && (
          <Button
            variant={isSpecial ? "default" : "outline"}
            size="sm"
            onClick={onToggleSpecial}
            title={
              isSpecial
                ? "Remove drawing day from Special Days"
                : "Mark drawing day as Special"
            }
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
