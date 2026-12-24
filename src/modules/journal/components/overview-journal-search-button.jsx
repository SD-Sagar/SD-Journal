"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JournalSearchDialog } from "@/modules/journal/components/journal-search-dialog";
import { journalService } from "@/modules/journal/services/journal-service";
import { drawingsService } from "@/modules/drawings/services/drawings-service";

export function OverviewJournalSearchButton({ entries = [] }) {
  const [open, setOpen] = useState(false);
  const [allEntries, setAllEntries] = useState(entries);
  const [allDrawings, setAllDrawings] = useState([]);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    Promise.all([
      journalService.listEntryDates().catch(() => entries),
      drawingsService.listEntryDates().catch(() => []),
    ]).then(([jList, dList]) => {
      if (!active) return;
      if (Array.isArray(jList) && jList.length > 0) setAllEntries(jList);
      if (Array.isArray(dList)) setAllDrawings(dList);
    });
    return () => {
      active = false;
    };
  }, [entries]);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Search className="h-4 w-4" />
        Search &amp; Special
      </Button>
      <JournalSearchDialog
        open={open}
        onOpenChange={setOpen}
        entries={allEntries}
        drawings={allDrawings}
        onSelectItem={(item) => {
          const base = item.kind === "drawing" ? "/drawings" : "/journal";
          router.push(`${base}?date=${item.entry_date}`);
        }}
      />
    </>
  );
}
