import {
  decryptPassword,
  encryptPassword,
  isEncryptedPassword,
} from "@/lib/crypto/password-cipher";

const ALLOWED_UPDATE_FIELDS = [
  "title",
  "username",
  "password",
  "website_url",
  "notes",
  "is_pinned",
  "is_archived",
  "bg_type",
  "bg_color",
  "bg_image_url",
  "bg_image_public_id",
  "bg_image_position",
  "bg_overlay_opacity",
  "generator_config",
];

function decryptEntryRow(row) {
  if (!row) return row;
  try {
    return {
      ...row,
      password: decryptPassword(row.password),
      is_encrypted: true,
    };
  } catch {
    return {
      ...row,
      password: "",
      decryption_error: true,
      is_encrypted: true,
    };
  }
}

async function autoEncryptLegacyPlaintextRows(supabase, userId, rows) {
  const legacyRows = (rows || []).filter(
    (r) => r.password && !isEncryptedPassword(r.password)
  );
  if (legacyRows.length === 0) return;

  await Promise.allSettled(
    legacyRows.map((r) =>
      supabase
        .from("password_archive")
        .update({ password: encryptPassword(r.password) })
        .eq("id", r.id)
        .eq("user_id", userId)
    )
  );
}

export const passwordsServerService = {
  async listEntries(supabase, userId) {
    const { data, error } = await supabase
      .from("password_archive")
      .select("*")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    const rows = data || [];

    // Upgrade any legacy unencrypted rows silently on server read
    await autoEncryptLegacyPlaintextRows(supabase, userId, rows);

    return rows.map(decryptEntryRow);
  },

  async createEntry(supabase, userId, payload) {
    const dbPayload = {
      user_id: userId,
      title: payload.title ?? "",
      username: payload.username ?? "",
      password: encryptPassword(payload.password ?? ""),
      website_url: payload.website_url ?? "",
      notes: payload.notes ?? "",
      is_pinned: Boolean(payload.is_pinned),
      is_archived: Boolean(payload.is_archived),
      bg_type: payload.bg_type ?? "color",
      bg_color: payload.bg_color ?? "default",
      bg_image_url: payload.bg_image_url ?? null,
      bg_image_public_id: payload.bg_image_public_id ?? null,
      bg_image_position: payload.bg_image_position ?? "center",
      bg_overlay_opacity: payload.bg_overlay_opacity ?? 0.35,
      generator_config: payload.generator_config ?? null,
    };

    const { data, error } = await supabase
      .from("password_archive")
      .insert(dbPayload)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return decryptEntryRow(data);
  },

  async updateEntry(supabase, userId, id, patch) {
    const safePatch = {};
    for (const key of ALLOWED_UPDATE_FIELDS) {
      if (patch[key] !== undefined) {
        safePatch[key] = patch[key];
      }
    }

    if (safePatch.password !== undefined) {
      safePatch.password = encryptPassword(safePatch.password ?? "");
    }

    if (Object.keys(safePatch).length === 0) {
      throw new Error("No valid fields provided for update.");
    }

    const { data, error } = await supabase
      .from("password_archive")
      .update(safePatch)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return decryptEntryRow(data);
  },

  async deleteEntry(supabase, userId, id) {
    const { error } = await supabase
      .from("password_archive")
      .update({
        deleted_at: new Date().toISOString(),
        is_pinned: false,
      })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw new Error(error.message);
  },

  async restoreBackup(supabase, userId, { strategy, records }) {
    if (strategy === "replace") {
      const { error: deleteErr } = await supabase
        .from("password_archive")
        .delete()
        .eq("user_id", userId)
        .is("deleted_at", null);

      if (deleteErr) throw new Error(deleteErr.message);
    }

    const { data: existingEntries, error: fetchErr } = await supabase
      .from("password_archive")
      .select("id, title, username, password")
      .eq("user_id", userId)
      .is("deleted_at", null);

    if (fetchErr) throw new Error(fetchErr.message);

    const existingIds = new Set((existingEntries || []).map((n) => n.id));
    const existingFingerprints = new Set(
      (existingEntries || []).map((n) => {
        let plain = "";
        try {
          plain = decryptPassword(n.password);
        } catch {
          plain = "";
        }
        return `${(n.title || "").trim()}::${(n.username || "").trim()}::${plain}`;
      })
    );

    let imported = 0;
    let skipped = 0;
    const failed = [];

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const plainPassword = rec.password || "";
      const fp = `${(rec.title || "").trim()}::${(
        rec.username || ""
      ).trim()}::${plainPassword}`;

      if ((rec.id && existingIds.has(rec.id)) || existingFingerprints.has(fp)) {
        skipped++;
        continue;
      }

      const { error } = await supabase.from("password_archive").insert({
        user_id: userId,
        title: rec.title || "",
        username: rec.username || "",
        password: encryptPassword(plainPassword),
        website_url: rec.website_url || "",
        notes: rec.notes || "",
        is_pinned: Boolean(rec.is_pinned),
        is_archived: Boolean(rec.is_archived),
        bg_type: rec.bg_type || "color",
        bg_color: rec.bg_color || "default",
        bg_image_url: rec.bg_image_url || null,
        bg_image_public_id: rec.bg_image_public_id || null,
        bg_image_position: rec.bg_image_position || "center",
        bg_overlay_opacity: rec.bg_overlay_opacity ?? 0.35,
        generator_config: rec.generator_config || null,
      });

      if (error) {
        failed.push(
          `Password #${i + 1} (${rec.title || "Untitled"}): ${error.message}`
        );
      } else {
        imported++;
        existingFingerprints.add(fp);
      }
    }

    return { imported, skipped, failed };
  },
};
