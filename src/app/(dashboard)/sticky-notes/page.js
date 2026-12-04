import { createClient } from "@/lib/supabase/server";
import { StickyNotesWorkspace } from "@/modules/sticky-notes/components/sticky-notes-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sticky Notes — SD-Journal",
};

export default async function StickyNotesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: notes } = await supabase
    .from("sticky_notes")
    .select("*")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  return <StickyNotesWorkspace initialNotes={notes || []} />;
}
