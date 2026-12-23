import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { passwordArchiveExportSchema } from "@/modules/passwords/validations/password-schema";
import { passwordsServerService } from "@/modules/passwords/services/passwords-server-service";

export async function POST(request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const strategy = body?.strategy === "replace" ? "replace" : "merge";
    const validated = passwordArchiveExportSchema.safeParse({
      ...(body?.backup || {}),
    });

    if (!validated.success) {
      return NextResponse.json(
        {
          error:
            validated.error.issues[0]?.message ||
            "Invalid Password Archive backup payload.",
        },
        { status: 400 }
      );
    }

    const result = await passwordsServerService.restoreBackup(supabase, user.id, {
      strategy,
      records: validated.data.records,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to restore password backup." },
      { status: 500 }
    );
  }
}
