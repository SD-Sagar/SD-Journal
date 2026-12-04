import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deleteCloudinaryAsset } from "@/lib/cloudinary/server";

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
    const publicId = typeof body.publicId === "string" ? body.publicId.trim() : "";

    if (!publicId) {
      return NextResponse.json(
        { error: "Missing Cloudinary publicId." },
        { status: 400 }
      );
    }

    // Enforce user-scoped folder ownership before deleting
    const expectedPrefix = `sd-journal/${user.id}/`;
    if (!publicId.startsWith(expectedPrefix)) {
      return NextResponse.json(
        { error: "Forbidden asset reference." },
        { status: 403 }
      );
    }

    const result = await deleteCloudinaryAsset(publicId);
    return NextResponse.json({ success: true, result });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to delete asset." },
      { status: 500 }
    );
  }
}
