"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { downloadJsonFile } from "@/lib/utils/export-schema";

/**
 * Reusable module-independent Export & Restore modal.
 * Validates module backup JSON, shows preview, lets the user pick Merge vs Replace,
 * requires confirmation before destructive Replace, and reports per-record results.
 */
export function ExportRestoreDialog({
  open,
  onOpenChange,
  moduleName,
  moduleLabel,
  onExport,
  onParseAndValidate,
  onRestore,
}) {
  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState("export");
  const [isExporting, setIsExporting] = useState(false);
  const [parsedPreview, setParsedPreview] = useState(null);
  const [parseError, setParseError] = useState("");
  const [strategy, setStrategy] = useState("merge");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState(null);

  function resetRestoreState() {
    setParsedPreview(null);
    setParseError("");
    setConfirmReplace(false);
    setRestoreResult(null);
    setStrategy("merge");
  }

  async function handleExportClick() {
    try {
      setIsExporting(true);
      const payload = await onExport();
      const dateStamp = new Date().toISOString().slice(0, 10);
      downloadJsonFile(`sd-journal-${moduleName}-${dateStamp}.json`, payload);
    } finally {
      setIsExporting(false);
    }
  }

  async function handleFileSelected(file) {
    resetRestoreState();
    if (!file) return;

    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const preview = onParseAndValidate(raw);
      setParsedPreview({ ...preview, fileName: file.name, raw });
    } catch (err) {
      setParseError(
        err?.message || "Invalid JSON file. Please select a valid backup."
      );
    }
  }

  async function handleRestoreExecute() {
    if (!parsedPreview) return;
    if (strategy === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }

    try {
      setIsRestoring(true);
      const result = await onRestore(parsedPreview.validated, { strategy });
      setRestoreResult(result);
      setConfirmReplace(false);
    } catch (err) {
      setParseError(err?.message || "Restore failed.");
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) resetRestoreState();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{moduleLabel} — Backup & Restore</DialogTitle>
          <DialogDescription>
            Export or restore only your {moduleLabel.toLowerCase()} data using a
            versioned JSON file.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="export">Export JSON</TabsTrigger>
            <TabsTrigger value="restore">Restore JSON</TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="space-y-4">
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground space-y-2">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <FileJson className="h-4 w-4 text-ring" />
                <span>Independent {moduleLabel} Archive</span>
              </div>
              <p>
                Downloads a complete, restorable JSON backup including metadata,
                relationships, and Cloudinary asset references.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button onClick={handleExportClick} disabled={isExporting}>
                <Download className="h-4 w-4" />
                {isExporting ? "Preparing JSON..." : `Export ${moduleLabel}`}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="restore" className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-center transition hover:bg-muted/70 cursor-pointer"
            >
              <Upload className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium">
                {parsedPreview
                  ? parsedPreview.fileName
                  : `Choose ${moduleLabel} backup (.json)`}
              </span>
              <span className="text-xs text-muted-foreground">
                Validated before any changes are written
              </span>
            </button>

            {parseError && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {parsedPreview && !restoreResult && (
              <div className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">Backup Preview</span>
                  <Badge variant="outline">
                    v{parsedPreview.version}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Exported: {new Date(parsedPreview.exportedAt).toLocaleString()}
                </p>
                <p className="text-sm text-foreground">
                  {parsedPreview.summary}
                </p>

                <div className="space-y-2 pt-2 border-t border-border">
                  <p className="text-xs font-medium text-muted-foreground">
                    Import Strategy
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStrategy("merge");
                        setConfirmReplace(false);
                      }}
                      className={`rounded-lg border p-2.5 text-left text-xs transition cursor-pointer ${
                        strategy === "merge"
                          ? "border-primary bg-accent font-medium"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="font-semibold text-foreground">Merge</div>
                      <div className="text-muted-foreground mt-0.5">
                        Keep existing data and add/skip duplicates safely
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStrategy("replace");
                        setConfirmReplace(false);
                      }}
                      className={`rounded-lg border p-2.5 text-left text-xs transition cursor-pointer ${
                        strategy === "replace"
                          ? "border-destructive bg-destructive/10 font-medium"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="font-semibold text-destructive">
                        Replace All
                      </div>
                      <div className="text-muted-foreground mt-0.5">
                        Clear current {moduleLabel.toLowerCase()} and restore
                        backup
                      </div>
                    </button>
                  </div>
                </div>

                {confirmReplace && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                    Warning: Replacing will permanently delete your existing{" "}
                    {moduleLabel.toLowerCase()} before restoring this file.
                    Click <strong>Confirm Replace</strong> below to proceed.
                  </div>
                )}
              </div>
            )}

            {restoreResult && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
                <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Restore Completed</span>
                </div>
                <p className="text-xs text-foreground">
                  Imported: <strong>{restoreResult.imported}</strong> · Skipped:{" "}
                  <strong>{restoreResult.skipped}</strong> · Failed:{" "}
                  <strong>{restoreResult.failed.length}</strong>
                </p>
                {restoreResult.failed.length > 0 && (
                  <ul className="max-h-28 overflow-y-auto space-y-1 text-xs text-destructive pt-1">
                    {restoreResult.failed.map((f, idx) => (
                      <li key={idx}>• {f}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              {parsedPreview && !restoreResult && (
                <Button
                  variant={confirmReplace ? "destructive" : "default"}
                  disabled={isRestoring}
                  onClick={handleRestoreExecute}
                >
                  {isRestoring
                    ? "Restoring..."
                    : confirmReplace
                    ? "Confirm Replace"
                    : "Restore Backup"}
                </Button>
              )}
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
