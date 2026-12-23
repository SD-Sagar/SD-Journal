import { getCachedServerContext } from "@/lib/supabase/server";
import { passwordsServerService } from "@/modules/passwords/services/passwords-server-service";
import { PasswordsWorkspace } from "@/modules/passwords/components/passwords-workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Password Archive — SD-Journal",
};

export default async function PasswordsPage() {
  const { supabase, user } = await getCachedServerContext();
  const entries = await passwordsServerService.listEntries(supabase, user.id);

  return <PasswordsWorkspace initialEntries={entries} />;
}
