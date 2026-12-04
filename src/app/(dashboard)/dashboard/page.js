import { createClient } from "@/lib/supabase/server";
import { DashboardOverview } from "@/modules/dashboard/components/dashboard-overview";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard — SD-Journal",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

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
      .eq("user_id", user.id)
      .eq("is_archived", false)
      .is("deleted_at", null)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("sticky_notes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_archived", false)
      .is("deleted_at", null),
    supabase
      .from("journal_entries")
      .select("id, entry_date, title, content_text, word_count")
      .eq("user_id", user.id)
      .order("entry_date", { ascending: false })
      .limit(4),
    supabase
      .from("journal_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("bookmarks")
      .select("id, title, url, created_at")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("bookmarks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("deleted_at", null),
  ]);

  const schemaMissing = Boolean(
    notesRes.error || journalRes.error || bookmarksRes.error
  );

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Friend";

  return (
    <DashboardOverview
      displayName={displayName}
      notes={notesRes.data || []}
      journalEntries={journalRes.data || []}
      bookmarks={bookmarksRes.data || []}
      stats={{
        notesCount: notesCountRes.count ?? 0,
        journalCount: journalCountRes.count ?? 0,
        bookmarksCount: bookmarksCountRes.count ?? 0,
      }}
      schemaMissing={schemaMissing}
    />
  );
}
