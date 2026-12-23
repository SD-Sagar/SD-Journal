import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { passwordEntryInputSchema } from "@/modules/passwords/validations/password-schema";
import { passwordsServerService } from "@/modules/passwords/services/passwords-server-service";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entries = await passwordsServerService.listEntries(supabase, user.id);
    return NextResponse.json({ entries });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load password archive." },
      { status: 500 }
    );
  }
}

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
    const parsed = passwordEntryInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input." },
        { status: 400 }
      );
    }

    const entry = await passwordsServerService.createEntry(
      supabase,
      user.id,
      parsed.data
    );
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to save password entry." },
      { status: 500 }
    );
  }
}
