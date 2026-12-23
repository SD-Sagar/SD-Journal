import { redirect } from "next/navigation";
import { getCachedServerContext } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }) {
  const { supabase, user } = await getCachedServerContext();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <AppShell user={user} profile={profile}>
      {children}
    </AppShell>
  );
}
