import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { passwordsServerService } from "@/modules/passwords/services/passwords-server-service";

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Missing entry id." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const patch = await request.json().catch(() => null);
    if (!patch || typeof patch !== "object") {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const entry = await passwordsServerService.updateEntry(
      supabase,
      user.id,
      id,
      patch
    );
    return NextResponse.json({ entry });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to update password entry." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Missing entry id." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await passwordsServerService.deleteEntry(supabase, user.id, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to delete password entry." },
      { status: 500 }
    );
  }
}
