"use client";

import { useState } from "react";
import { FileDown, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { journalController } from "@/modules/journal/controllers/journal-controller";
import {
  measureHtmlPageCount,
  printJournalPages,
  renderEntryContentToHtml,
} from "@/modules/journal/utils/journal-pdf";
import { formatDiaryHeading } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export function JournalPdfDialog({
  open,
  onOpenChange,
  currentDate,
  currentPage,
  currentTotalPages,
  currentEntrySnapshot,
  entryDates = [],
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <JournalPdfDialogBody
          key={`${currentDate}-${open ? "open" : "closed"}`}
          currentDate={currentDate}
          currentPage={currentPage}
          currentTotalPages={currentTotalPages}
          currentEntrySnapshot={currentEntrySnapshot}
          entryDates={entryDates}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function JournalPdfDialogBody({
  currentDate,
  currentPage,
  currentTotalPages,
  currentEntrySnapshot,
  entryDates,
  onClose,
}) {
  const [targetDate, setTargetDate] = useState(currentDate);
  const [dateTotalPages, setDateTotalPages] = useState(currentTotalPages);
  const [loadedData, setLoadedData] = useState({
    entry_date: currentDate,
    title: currentEntrySnapshot?.title || "",
    mood: currentEntrySnapshot?.mood || null,
    html: currentEntrySnapshot?.html || "<p></p>",
  });
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [pageScope, setPageScope] = useState("all"); // "current" | "all" | "range"
  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(currentTotalPages);

  const isViewingCurrentDate = targetDate === currentDate;

  async function handleDateChange(nextDate) {
    setTargetDate(nextDate);
    if (nextDate === currentDate) {
      setDateTotalPages(currentTotalPages);
      setLoadedData({
        entry_date: currentDate,
        title: currentEntrySnapshot?.title || "",
        mood: currentEntrySnapshot?.mood || null,
        html: currentEntrySnapshot?.html || "<p></p>",
      });
      setPageScope("all");
      setFromPage(1);
      setToPage(currentTotalPages);
      return;
    }

    setIsLoadingDate(true);
    try {
      const { entry } = await journalController.loadDate(nextDate);
      if (!entry) {
        setDateTotalPages(1);
        setLoadedData({
          entry_date: nextDate,
          title: "",
          mood: null,
          html: "<p></p>",
        });
        setPageScope("all");
        setFromPage(1);
        setToPage(1);
        return;
      }

      const html = renderEntryContentToHtml(entry.content_json);
      const count = measureHtmlPageCount(html);
      setDateTotalPages(count);
      setLoadedData({
        entry_date: nextDate,
        title: entry.title || "",
        mood: entry.mood || null,
        html,
      });
      setPageScope("all");
      setFromPage(1);
      setToPage(count);
    } catch (err) {
      toast.error(err.message || "Could not load selected date.");
    } finally {
      setIsLoadingDate(false);
    }
  }

  function handlePrint() {
    let start = 1;
    let end = dateTotalPages;

    if (pageScope === "current" && isViewingCurrentDate) {
      start = currentPage;
      end = currentPage;
    } else if (pageScope === "range") {
      start = Math.max(1, Math.min(Number(fromPage) || 1, dateTotalPages));
      end = Math.max(start, Math.min(Number(toPage) || start, dateTotalPages));
    }

    printJournalPages({
      entryDate: loadedData.entry_date,
      title: loadedData.title,
      mood: loadedData.mood,
      htmlString: loadedData.html,
      fromPage: start,
      toPage: end,
      totalPages: dateTotalPages,
    });
    onClose();
  }

  const writtenOptions = Array.from(
    new Set([currentDate, ...entryDates.map((d) => d.entry_date)])
  )
    .sort()
    .reverse();

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FileDown className="h-4 w-4" />
          Save Entry as PDF
        </DialogTitle>
        <DialogDescription>
          Choose a date and which numbered pages to include. Every exported page
          displays its date and page number.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>Diary Date</Label>
          <Select value={targetDate} onValueChange={handleDateChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {writtenOptions.map((d) => (
                <SelectItem key={d} value={d}>
                  {formatDiaryHeading(d).full}
                  {d === currentDate ? " (Current)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {isLoadingDate ? (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                Counting pages for this date...
              </span>
            ) : (
              `${dateTotalPages} ${
                dateTotalPages === 1 ? "page" : "pages"
              } available for this date`
            )}
          </p>
        </div>

        {dateTotalPages > 1 && (
          <div className="space-y-2">
            <Label>Pages to Include</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {isViewingCurrentDate && (
                <button
                  type="button"
                  onClick={() => setPageScope("current")}
                  className={cn(
                    "rounded-xl border p-2.5 text-left text-xs transition cursor-pointer",
                    pageScope === "current"
                      ? "border-primary bg-accent font-semibold"
                      : "border-border hover:bg-muted/50"
                  )}
                >
                  <div>Current Page</div>
                  <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                    Page {currentPage} only
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPageScope("all")}
                className={cn(
                  "rounded-xl border p-2.5 text-left text-xs transition cursor-pointer",
                  pageScope === "all"
                    ? "border-primary bg-accent font-semibold"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div>All Pages</div>
                <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                  Pages 1–{dateTotalPages}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPageScope("range")}
                className={cn(
                  "rounded-xl border p-2.5 text-left text-xs transition cursor-pointer",
                  pageScope === "range"
                    ? "border-primary bg-accent font-semibold"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <div>Page Range</div>
                <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                  Pick specific pages
                </div>
              </button>
            </div>

            {pageScope === "range" && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 p-3">
                <div className="space-y-1">
                  <Label htmlFor="pdf-from" className="text-xs">
                    From Page
                  </Label>
                  <Input
                    id="pdf-from"
                    type="number"
                    min={1}
                    max={dateTotalPages}
                    value={fromPage}
                    onChange={(e) => setFromPage(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pdf-to" className="text-xs">
                    To Page
                  </Label>
                  <Input
                    id="pdf-to"
                    type="number"
                    min={1}
                    max={dateTotalPages}
                    value={toPage}
                    onChange={(e) => setToPage(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <DialogFooter className="mt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handlePrint} disabled={isLoadingDate}>
          <Printer className="h-4 w-4" />
          Save PDF / Print
        </Button>
      </DialogFooter>
    </>
  );
}
