import { createClient } from "@/lib/supabase/server";
import { getTodayDateString } from "@/lib/utils/date";
import { DrawingWorkspace } from "@/modules/drawings/components/drawing-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Drawing Archive — SD-Journal",
};

export default async function DrawingsPage({ searchParams }) {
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

  const [entryRes, datesRes, assetsRes] = await Promise.all([
    supabase
      .from("drawing_entries")
      .select("*")
      .eq("user_id", user.id)
      .eq("entry_date", initialDate)
      .maybeSingle(),
    supabase
      .from("drawing_entries")
      .select("id, entry_date, page_count, element_count, updated_at")
      .eq("user_id", user.id)
      .order("entry_date", { ascending: false }),
    supabase
      .from("drawing_assets")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <DrawingWorkspace
      initialDate={initialDate}
      initialEntry={entryRes.data || null}
      initialEntryDates={datesRes.data || []}
      initialAssets={assetsRes.data || []}
    />
  );
}
