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
import { drawingsController } from "@/modules/drawings/controllers/drawings-controller";
import { printDrawingPages } from "@/modules/drawings/utils/drawing-engine";
import { formatDiaryHeading } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export function DrawingPdfDialog({
  open,
  onOpenChange,
  currentDate,
  currentPageIndex,
  currentPages,
  entryDates = [],
  isDark = false,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DrawingPdfDialogBody
          key={`${currentDate}-${open ? "open" : "closed"}`}
          currentDate={currentDate}
          currentPageIndex={currentPageIndex}
          currentPages={currentPages}
          entryDates={entryDates}
          isDark={isDark}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function DrawingPdfDialogBody({
  currentDate,
  currentPageIndex,
  currentPages,
  entryDates,
  isDark,
  onClose,
}) {
  const [targetDate, setTargetDate] = useState(currentDate);
  const [pagesToPrint, setPagesToPrint] = useState(currentPages);
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [pageScope, setPageScope] = useState("all");
  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(Math.max(1, currentPages.length));

  const isViewingCurrentDate = targetDate === currentDate;
  const totalPages = Math.max(1, pagesToPrint.length);

  async function handleDateChange(nextDate) {
    setTargetDate(nextDate);
    if (nextDate === currentDate) {
      setPagesToPrint(currentPages);
      setPageScope("all");
      setFromPage(1);
      setToPage(Math.max(1, currentPages.length));
      return;
    }

    setIsLoadingDate(true);
    try {
      const loaded = await drawingsController.loadDate(nextDate);
      const list = loaded?.pages?.length ? loaded.pages : [];
      setPagesToPrint(list);
      setPageScope("all");
      setFromPage(1);
      setToPage(Math.max(1, list.length));
    } catch (err) {
      toast.error(err.message || "Could not load selected drawing date.");
    } finally {
      setIsLoadingDate(false);
    }
  }

  async function handlePrint() {
    let start = 1;
    let end = totalPages;

    if (pageScope === "current" && isViewingCurrentDate) {
      start = currentPageIndex + 1;
      end = currentPageIndex + 1;
    } else if (pageScope === "range") {
      start = Math.max(1, Math.min(Number(fromPage) || 1, totalPages));
      end = Math.max(start, Math.min(Number(toPage) || start, totalPages));
    }

    setIsPrinting(true);
    try {
      await printDrawingPages({
        entryDate: targetDate,
        pages: pagesToPrint,
        fromPage: start,
        toPage: end,
        isDark,
      });
      onClose();
    } catch (err) {
      toast.error(err.message || "Failed to generate PDF.");
    } finally {
      setIsPrinting(false);
    }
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
          Save Drawings as PDF
        </DialogTitle>
        <DialogDescription>
          Choose a date and which numbered canvas pages to print or save as PDF.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>Drawing Date</Label>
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
                Loading pages...
              </span>
            ) : (
              `${totalPages} ${totalPages === 1 ? "page" : "pages"} for this date`
            )}
          </p>
        </div>

        {totalPages > 1 && (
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
                    Page {currentPageIndex + 1} only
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
                  Pages 1–{totalPages}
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
                  <Label htmlFor="draw-pdf-from" className="text-xs">
                    From Page
                  </Label>
                  <Input
                    id="draw-pdf-from"
                    type="number"
                    min={1}
                    max={totalPages}
                    value={fromPage}
                    onChange={(e) => setFromPage(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="draw-pdf-to" className="text-xs">
                    To Page
                  </Label>
                  <Input
                    id="draw-pdf-to"
                    type="number"
                    min={1}
                    max={totalPages}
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
        <Button onClick={handlePrint} disabled={isLoadingDate || isPrinting}>
          <Printer className="h-4 w-4" />
          {isPrinting ? "Preparing PDF..." : "Save PDF / Print"}
        </Button>
      </DialogFooter>
    </>
  );
}
