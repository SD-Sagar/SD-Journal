"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ExternalLink,
  Pin,
  StickyNote,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";
import { formatDiaryHeading, formatRelativeTime } from "@/lib/utils/date";
import { getDomainFromUrl, isSafeExternalUrl } from "@/lib/utils/url";
import { OverviewJournalSearchButton } from "@/modules/journal/components/overview-journal-search-button";

export function DashboardOverview({
  displayName,
  notes: initialNotes = [],
  journalEntries: initialJournalEntries = [],
  bookmarks: initialBookmarks = [],
  stats: initialStats,
  schemaMissing = false,
}) {
  const [snapshot, setSnapshot] = useState(
    () =>
      getCachedValue("dashboard:overview") ?? {
        notes: initialNotes,
        journalEntries: initialJournalEntries,
        bookmarks: initialBookmarks,
        stats: initialStats,
      }
  );

  useEffect(() => {
    setCachedValue("dashboard:overview", snapshot);
  }, [snapshot]);

  const refreshOverview = useCallback(async () => {
    try {
      const supabase = createClient();
      const [
        notesRes,
        notesCountRes,
        journalRes,
        journalCountRes,
        bookmarksRes,
        bookmarksCountRes,
      ] = await Promise.all([
        supabase
          .from("sticky_notes")
          .select("id, title, content, is_pinned, updated_at")
          .eq("is_archived", false)
          .is("deleted_at", null)
          .order("is_pinned", { ascending: false })
          .order("updated_at", { ascending: false })
          .limit(4),
        supabase
          .from("sticky_notes")
          .select("id", { count: "exact", head: true })
          .eq("is_archived", false)
          .is("deleted_at", null),
        supabase
          .from("journal_entries")
          .select("id, entry_date, title, content_text, word_count")
          .order("entry_date", { ascending: false })
          .limit(4),
        supabase
          .from("journal_entries")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("bookmarks")
          .select("id, title, url, created_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(4),
        supabase
          .from("bookmarks")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
      ]);

      if (notesRes.error || journalRes.error || bookmarksRes.error) return;

      setSnapshot({
        notes: notesRes.data || [],
        journalEntries: journalRes.data || [],
        bookmarks: bookmarksRes.data || [],
        stats: {
          notesCount: notesCountRes.count ?? 0,
          journalCount: journalCountRes.count ?? 0,
          bookmarksCount: bookmarksCountRes.count ?? 0,
        },
      });
    } catch {
      // ignore background refresh failures
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshOverview();
    }, 0);

    function onFocusOrVisible() {
      if (document.visibilityState !== "hidden") {
        refreshOverview();
      }
    }

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-dashboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sticky_notes" },
        () => refreshOverview()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_entries" },
        () => refreshOverview()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookmarks" },
        () => refreshOverview()
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      supabase.removeChannel(channel);
    };
  }, [refreshOverview]);

  const { notes, journalEntries, bookmarks, stats } = snapshot;

  return (
    <div className="space-y-7">
      {schemaMissing && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold text-amber-800 dark:text-amber-300">
            Database setup required
          </p>
          <p className="mt-1 text-muted-foreground">
            One or more SD-Journal tables were not found in Supabase yet. Run{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              supabase/migrations/001_initial_schema.sql
            </code>{" "}
            in your Supabase SQL Editor and refresh.
          </p>
        </div>
      )}

      {/* Greeting Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Your Personal Workspace
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">
            Good to see you, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Jump right back into today&apos;s diary page, pin quick notes, or
            organize saved links.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/journal">
              <BookOpen className="h-4 w-4" />
              Write Today&apos;s Entry
            </Link>
          </Button>
          <OverviewJournalSearchButton entries={journalEntries} />
          <Button variant="outline" asChild>
            <Link href="/sticky-notes">
              <StickyNote className="h-4 w-4" />
              New Note
            </Link>
          </Button>
        </div>
      </div>

      {/* Module Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/sticky-notes" className="group">
          <Card className="h-full transition-all group-hover:border-ring/60 group-hover:shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Sticky Notes
              </CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:bg-sky-400/15 dark:text-sky-300">
                <StickyNote className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.notesCount}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Active notes in your board
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/journal" className="group">
          <Card className="h-full transition-all group-hover:border-ring/60 group-hover:shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Journal Entries
              </CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:bg-sky-400/15 dark:text-sky-300">
                <BookOpen className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.journalCount}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Days captured in your diary
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/bookmarks" className="group">
          <Card className="h-full transition-all group-hover:border-ring/60 group-hover:shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Saved Bookmarks
              </CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:bg-sky-400/15 dark:text-sky-300">
                <Bookmark className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.bookmarksCount}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Curated links across folders
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Activity Across All Three Modules */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Journal Entries */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Diary Pages</CardTitle>
            <Link
              href="/journal"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Open <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-3">
            {journalEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No journal entries yet. Start today&apos;s page!
              </p>
            ) : (
              journalEntries.map((entry) => {
                const heading = formatDiaryHeading(entry.entry_date);
                return (
                  <Link
                    key={entry.id}
                    href={`/journal?date=${entry.entry_date}`}
                    className="block rounded-xl border border-border bg-muted/30 p-3 transition hover:bg-accent/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-sm font-semibold">
                        {heading.short}
                      </span>
                      <Badge variant="secondary">{entry.word_count} words</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {entry.content_text || entry.title || "Untitled entry"}
                    </p>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Recent Sticky Notes */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Sticky Notes</CardTitle>
            <Link
              href="/sticky-notes"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Board <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col space-y-3">
            {notes.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 p-6 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <StickyNote className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No sticky notes yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Capture a quick thought, reminder, or idea.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-4">
                  <Link href="/sticky-notes">+ New Sticky Note</Link>
                </Button>
              </div>
            ) : (
              notes.map((note) => (
                <Link
                  key={note.id}
                  href="/sticky-notes"
                  className="block rounded-xl border border-border bg-muted/30 p-3 transition hover:bg-accent/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {note.title || "Untitled note"}
                    </span>
                    {note.is_pinned && (
                      <Pin className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-sky-300" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {note.content || "Empty note"}
                  </p>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Bookmarks */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Bookmarks</CardTitle>
            <Link
              href="/bookmarks"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Library <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-3">
            {bookmarks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No bookmarks saved yet. Save your first link!
              </p>
            ) : (
              bookmarks.map((bm) => {
                const safeHref = isSafeExternalUrl(bm.url) ? bm.url : "#";
                return (
                  <a
                    key={bm.id}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3 transition hover:bg-accent/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{bm.title}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {getDomainFromUrl(bm.url)} ·{" "}
                        {formatRelativeTime(bm.created_at)}
                      </p>
                    </div>
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </a>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
