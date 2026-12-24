"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JournalSearchDialog } from "@/modules/journal/components/journal-search-dialog";

export function OverviewJournalSearchButton({ entries = [] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Search className="h-4 w-4" />
        Search &amp; Special
      </Button>
      <JournalSearchDialog
        open={open}
        onOpenChange={setOpen}
        entries={entries}
        onSelectDate={(date) => router.push(`/journal?date=${date}`)}
      />
    </>
  );
}
