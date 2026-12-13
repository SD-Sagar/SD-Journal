import { createClient } from "@/lib/supabase/server";
import { PasswordsWorkspace } from "@/modules/passwords/components/passwords-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Password Archive — SD-Journal",
};

export default async function PasswordsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: entries } = await supabase
    .from("password_archive")
    .select("*")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  return <PasswordsWorkspace initialEntries={entries || []} />;
}
