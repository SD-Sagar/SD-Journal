import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateSignedUploadParams } from "@/lib/cloudinary/server";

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

    const body = await request.json().catch(() => ({}));
    const allowedScopes = new Set([
      "sticky-notes",
      "journal",
      "bookmarks",
      "drawings",
    ]);
    const scope = allowedScopes.has(body.scope) ? body.scope : "journal";

    const folder = `sd-journal/${user.id}/${scope}`;
    const signed = generateSignedUploadParams({ folder });

    return NextResponse.json(signed);
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to sign upload request." },
      { status: 500 }
    );
  }
}
