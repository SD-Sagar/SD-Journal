import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildJournalPreviewText,
  compactTipTapJson,
  isJournalPayloadEmpty,
} from "@/modules/journal/utils/storage-optimizer";

/**
 * Lightweight keepalive endpoint used on `pagehide` / `visibilitychange`
 * so mobile browsers finishing or closing a tab never drop the last typed draft.
 */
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
    if (
      !body ||
      !body.entry_date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(body.entry_date)
    ) {
      return NextResponse.json(
        { error: "Invalid entry payload." },
        { status: 400 }
      );
    }

    const isEmpty = isJournalPayloadEmpty({
      title: body.title,
      mood: body.mood,
      word_count: Number(body.word_count || 0),
    });

    if (isEmpty) {
      const { data: existing } = await supabase
        .from("journal_entries")
        .select("id")
        .eq("user_id", user.id)
        .eq("entry_date", body.entry_date)
        .maybeSingle();

      if (!existing) {
        return NextResponse.json({ ok: true, skippedEmpty: true });
      }
    }

    const { data, error } = await supabase
      .from("journal_entries")
      .upsert(
        {
          user_id: user.id,
          entry_date: body.entry_date,
          title: typeof body.title === "string" ? body.title : "",
          content_json: compactTipTapJson(
            body.content_json || {
              type: "doc",
              content: [{ type: "paragraph" }],
            }
          ),
          content_text: buildJournalPreviewText(body.content_text, 200),
          mood: body.mood || null,
          word_count: Number(body.word_count || 0),
        },
        { onConflict: "user_id,entry_date" }
      )
      .select("id, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, entry: data });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to sync entry." },
      { status: 500 }
    );
  }
}
