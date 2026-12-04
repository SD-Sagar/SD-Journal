import { createClient } from "@/lib/supabase/server";
import { getTodayDateString } from "@/lib/utils/date";
import { JournalWorkspace } from "@/modules/journal/components/journal-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Personal Journal — SD-Journal",
};

export default async function JournalPage({ searchParams }) {
  const resolvedParams = await searchParams;
  const requestedDate = resolvedParams?.date;
  const initialDate =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : getTodayDateString();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [entryRes, datesRes] = await Promise.all([
    supabase
      .from("journal_entries")
      .select("*")
      .eq("user_id", user.id)
      .eq("entry_date", initialDate)
      .maybeSingle(),
    supabase
      .from("journal_entries")
      .select("id, entry_date, title, mood, word_count")
      .eq("user_id", user.id)
      .order("entry_date", { ascending: false }),
  ]);

  let attachments = [];
  if (entryRes.data) {
    const { data: attData } = await supabase
      .from("journal_image_attachments")
      .select("*")
      .eq("journal_entry_id", entryRes.data.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    attachments = attData || [];
  }

  return (
    <JournalWorkspace
      initialDate={initialDate}
      initialEntry={entryRes.data || null}
      initialAttachments={attachments}
      initialEntryDates={datesRes.data || []}
    />
  );
}
