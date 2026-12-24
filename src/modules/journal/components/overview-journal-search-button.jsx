"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { JournalSearchDialog } from "@/modules/journal/components/journal-search-dialog";
import { journalService } from "@/modules/journal/services/journal-service";
import { drawingsService } from "@/modules/drawings/services/drawings-service";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function OverviewJournalSearchButton({ entries = [] }) {
  const [open, setOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [allEntries, setAllEntries] = useState(
    () => getCachedValue("journal:dates") ?? entries
  );
  const [allDrawings, setAllDrawings] = useState(
    () => getCachedValue("drawings:dates") ?? []
  );
  const router = useRouter();

  const refreshSearchData = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setIsRefreshing(true);
    try {
      const [jList, dList] = await Promise.all([
        journalService.listEntryDates().catch(() => null),
        drawingsService.listEntryDates().catch(() => null),
      ]);
      if (Array.isArray(jList)) {
        setAllEntries(jList);
        setCachedValue("journal:dates", jList);
      }
      if (Array.isArray(dList)) {
        setAllDrawings(dList);
        setCachedValue("drawings:dates", dList);
      }
    } finally {
      if (showSpinner) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshSearchData();
    }, 0);

    function onFocusOrVisible() {
      if (document.visibilityState !== "hidden") {
        refreshSearchData();
      }
    }

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-overview-search")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_entries" },
        () => refreshSearchData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "drawing_entries" },
        () => refreshSearchData()
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      supabase.removeChannel(channel);
    };
  }, [refreshSearchData]);

  function handleOpen() {
    const cachedJ = getCachedValue("journal:dates");
    const cachedD = getCachedValue("drawings:dates");
    if (Array.isArray(cachedJ)) setAllEntries(cachedJ);
    if (Array.isArray(cachedD)) setAllDrawings(cachedD);
    setOpen(true);
    refreshSearchData({ showSpinner: true });
  }

  return (
    <>
      <Button variant="outline" onClick={handleOpen}>
        <Search className="h-4 w-4" />
        Search &amp; Special
      </Button>
      <JournalSearchDialog
        open={open}
        onOpenChange={setOpen}
        entries={allEntries}
        drawings={allDrawings}
        isRefreshing={isRefreshing}
        onSelectItem={(item) => {
          if (item.kind === "drawing") {
            router.push(
              `/drawings?date=${item.entry_date}&page=${item.pageNumber || 1}`
            );
          } else {
            const blockQuery =
              typeof item.blockIndex === "number" && item.blockIndex >= 0
                ? `&block=${item.blockIndex}`
                : "";
            router.push(`/journal?date=${item.entry_date}${blockQuery}`);
          }
        }}
      />
    </>
  );
}
