"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  Loader2,
  Paintbrush,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  extractDrawingPageSummaries,
  extractJournalPageSections,
} from "@/modules/journal/utils/search-indexer";
import { cn } from "@/lib/utils/cn";

function scoreItem(item, query) {
  const q = query.trim().toLowerCase();
  if (!q) return 1;

  const title = (item.title || "").toLowerCase();
  const displayTitle = (item.displayTitle || "").toLowerCase();
  const date = (item.entry_date || "").toLowerCase();
  const mood = (item.mood || "").toLowerCase();
  const kind = item.kind;
  const pageText = (item.pageLabel || "").toLowerCase();

  let score = 0;

  if (title === q || displayTitle === q) score += 140;
  else if (title.startsWith(q) || displayTitle.startsWith(q)) score += 95;
  else if (title.includes(q) || displayTitle.includes(q)) score += 60;

  if (date === q) score += 100;
  else if (date.includes(q)) score += 45;

  if (mood === q) score += 35;
  else if (mood.includes(q)) score += 20;

  if (kind.includes(q) || pageText.includes(q)) score += 15;

  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    let matched = 0;
    for (const w of words) {
      if (
        title.includes(w) ||
        displayTitle.includes(w) ||
        date.includes(w) ||
        mood.includes(w) ||
        kind.includes(w) ||
        pageText.includes(w)
      ) {
        matched += 1;
      }
    }
    if (matched === words.length) score += 45;
    else if (matched > 0) score += Math.round((matched / words.length) * 30);
  }

  return score;
}

export function JournalSearchDialog({
  open,
  onOpenChange,
  entries = [],
  drawings = [],
  isRefreshing = false,
  onSelectDate,
  onSelectItem,
}) {
  const [tab, setTab] = useState("all"); // "all" | "special"
  const [typeFilter, setTypeFilter] = useState("all"); // "all" | "journal" | "drawing"
  const [query, setQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  const allItems = useMemo(() => {
    const jItems = [];
    for (const e of entries) {
      const sections =
        Array.isArray(e.page_sections) && e.page_sections.length > 0
          ? e.page_sections
          : extractJournalPageSections(e);

      const multi = sections.length > 1;
      for (const sec of sections) {
        const cleanTitle = (sec.title || "").trim();
        jItems.push({
          ...e,
          uid: `journal-${e.entry_date}-s${sec.sectionNumber}-b${sec.blockIndex}`,
          kind: "journal",
          title: cleanTitle,
          mood: sec.mood || null,
          blockIndex: sec.blockIndex,
          sectionNumber: sec.sectionNumber,
          totalSections: sections.length,
          pageLabel: multi ? `Page ${sec.sectionNumber}` : "",
          displayTitle:
            cleanTitle ||
            (multi ? `Untitled (Page ${sec.sectionNumber})` : "Untitled Entry"),
        });
      }
    }

    const dItems = [];
    for (const d of drawings) {
      const pageSummaries =
        Array.isArray(d.page_summaries) && d.page_summaries.length > 0
          ? d.page_summaries
          : extractDrawingPageSummaries(d);

      const multi = pageSummaries.length > 1;
      for (const p of pageSummaries) {
        const cleanTitle = (p.title || "").trim();
        dItems.push({
          ...d,
          uid: `drawing-${d.entry_date}-p${p.pageIndex}`,
          kind: "drawing",
          title: cleanTitle,
          mood: p.mood || null,
          pageIndex: p.pageIndex,
          pageNumber: p.pageNumber,
          totalPages: pageSummaries.length,
          strokeCount: p.strokeCount,
          pageLabel: multi ? `Page ${p.pageNumber} of ${pageSummaries.length}` : "",
          displayTitle:
            cleanTitle ||
            (multi
              ? `Drawing Page ${p.pageNumber} — ${d.entry_date}`
              : `Drawing — ${d.entry_date}`),
        });
      }
    }

    return [...jItems, ...dItems].sort((a, b) => {
      const dateCmp = (b.entry_date || "").localeCompare(a.entry_date || "");
      if (dateCmp !== 0) return dateCmp;
      if (a.kind !== b.kind) return a.kind === "journal" ? -1 : 1;
      return (a.sectionNumber || a.pageNumber || 1) - (b.sectionNumber || b.pageNumber || 1);
    });
  }, [entries, drawings]);

  const availableMoods = useMemo(() => {
    const set = new Set();
    for (const item of allItems) {
      if (item.mood) set.add(item.mood);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allItems]);

  const specialCount = useMemo(
    () => allItems.filter((e) => e.is_special).length,
    [allItems]
  );

  const filteredItems = useMemo(() => {
    const list = allItems.filter((e) => {
      if (tab === "special" && !e.is_special) return false;
      if (typeFilter !== "all" && e.kind !== typeFilter) return false;
      if (moodFilter !== "all" && (e.mood || "") !== moodFilter) return false;
      if (dateFilter && e.entry_date !== dateFilter) return false;
      return true;
    });

    const q = query.trim();
    if (!q) {
      return list;
    }

    return list
      .map((item) => ({ item, score: scoreItem(item, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.item.entry_date || "").localeCompare(a.item.entry_date || "");
      })
      .map((x) => x.item);
  }, [allItems, tab, typeFilter, moodFilter, dateFilter, query]);

  const handleSelect = (item) => {
    if (onSelectItem) {
      onSelectItem(item);
    } else {
      onSelectDate?.(item.entry_date);
    }
    onOpenChange(false);
  };

  const clearFilters = () => {
    setQuery("");
    setMoodFilter("all");
    setDateFilter("");
    setTypeFilter("all");
  };

  const hasDrawings = drawings.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-3 p-3.5 sm:p-6">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center justify-between gap-2 pr-6 text-base sm:text-lg">
            <span className="flex items-center gap-2">
              <Search className="h-4 w-4 text-primary" />
              Search Entries &amp; Special Days
            </span>
            {isRefreshing && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Tabs: All vs Special + Type filter */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTab("all")}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
                tab === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              )}
            >
              All ({allItems.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("special")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
                tab === "special"
                  ? "bg-amber-500 text-white"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              )}
            >
              <Star className="h-3.5 w-3.5 fill-current" />
              Special ({specialCount})
            </button>
          </div>

          {hasDrawings && (
            <div className="flex items-center gap-1">
              {["all", "journal", "drawing"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={cn(
                    "rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors",
                    typeFilter === t
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-muted/60"
                  )}
                >
                  {t === "all" ? "All Types" : `${t}s`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filter Controls */}
        <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any page title, drawing title, date, mood..."
              className="pl-8 text-sm"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-6 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <select
                value={moodFilter}
                onChange={(e) => setMoodFilter(e.target.value)}
                aria-label="Filter by mood"
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
              >
                <option value="all">All Moods</option>
                {availableMoods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 sm:col-span-3">
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="h-9 min-w-0 flex-1 text-xs sm:text-sm"
              />
              {(query ||
                moodFilter !== "all" ||
                dateFilter ||
                typeFilter !== "all") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={clearFilters}
                  title="Clear filters"
                  aria-label="Clear filters"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Results List */}
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              <p>No matching entries found.</p>
              {(query ||
                moodFilter !== "all" ||
                dateFilter ||
                typeFilter !== "all") && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={clearFilters}
                  className="mt-1"
                >
                  Reset filters
                </Button>
              )}
            </div>
          ) : (
            filteredItems.map((item) => (
              <button
                key={item.uid}
                type="button"
                onClick={() => handleSelect(item)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {item.is_special && (
                      <Star className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
                    )}
                    <span className="truncate text-sm font-medium text-foreground">
                      {item.displayTitle}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {item.kind === "drawing" ? (
                        <Paintbrush className="h-2.5 w-2.5" />
                      ) : (
                        <BookOpen className="h-2.5 w-2.5" />
                      )}
                      {item.kind === "drawing" ? "Drawing" : "Journal"}
                    </span>
                    {item.pageLabel && (
                      <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                        {item.pageLabel}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {item.entry_date}
                    </span>
                    {item.mood && (
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px]">
                        {item.mood}
                      </span>
                    )}
                    {item.kind === "journal" &&
                      typeof item.word_count === "number" && (
                        <span>{item.word_count} words</span>
                      )}
                    {item.kind === "drawing" && (
                      <span>
                        {item.strokeCount ?? item.element_count ?? 0} strokes
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
