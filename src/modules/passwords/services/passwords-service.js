async function parseApiJson(res, fallbackMessage) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || fallbackMessage);
  }
  return data;
}

export const passwordsService = {
  async listEntries() {
    const res = await fetch("/api/passwords", {
      method: "GET",
      cache: "no-store",
    });
    const data = await parseApiJson(res, "Failed to load password archive.");
    return data.entries || [];
  },

  async createEntry(payload) {
    const res = await fetch("/api/passwords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await parseApiJson(res, "Failed to save password entry.");
    return data.entry;
  },

  async updateEntry(id, patch) {
    const res = await fetch(`/api/passwords/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await parseApiJson(res, "Failed to update password entry.");
    return data.entry;
  },

  async deleteEntry(entry) {
    const res = await fetch(`/api/passwords/${encodeURIComponent(entry.id)}`, {
      method: "DELETE",
    });
    await parseApiJson(res, "Failed to delete password entry.");
  },

  async replaceAllAndRestore(validatedData) {
    const res = await fetch("/api/passwords/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        strategy: "replace",
        backup: validatedData,
      }),
    });
    return parseApiJson(res, "Failed to replace password backup.");
  },

  async mergeRestore(validatedData) {
    const res = await fetch("/api/passwords/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        strategy: "merge",
        backup: validatedData,
      }),
    });
    return parseApiJson(res, "Failed to merge password backup.");
  },
};
