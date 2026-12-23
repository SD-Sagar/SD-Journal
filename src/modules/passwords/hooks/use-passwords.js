"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { passwordsController } from "@/modules/passwords/controllers/passwords-controller";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function usePasswords(initialEntries = []) {
  const [entries, setEntries] = useState(
    () => getCachedValue("passwords") ?? initialEntries
  );
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("active");
  const [sortBy, setSortBy] = useState("updated");
  const [saveState, setSaveState] = useState("idle");
  const debounceTimers = useRef(new Map());

  useEffect(() => {
    setCachedValue("passwords", entries);
  }, [entries]);

  const refreshEntries = useCallback(async ({ silent = false } = {}) => {
    if (debounceTimers.current.size > 0) return;
    try {
      if (!silent) setIsLoading(true);
      const data = await passwordsController.loadEntries();
      if (debounceTimers.current.size === 0) {
        setEntries(data);
      }
    } catch (err) {
      if (!silent) {
        toast.error(err.message || "Failed to load password archive.");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    passwordsController
      .loadEntries()
      .then((data) => {
        if (active && debounceTimers.current.size === 0) {
          setEntries(data);
        }
      })
      .catch(() => {});

    function onFocusOrVisible() {
      if (document.visibilityState !== "hidden") {
        refreshEntries({ silent: true });
      }
    }

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-live-passwords")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "password_archive" },
        () => refreshEntries({ silent: true })
      )
      .subscribe();

    const timers = debounceTimers.current;
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      supabase.removeChannel(channel);
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [refreshEntries]);

  const createEntry = useCallback(async (input) => {
    try {
      setSaveState("saving");
      const created = await passwordsController.create(input);
      setEntries((prev) => [created, ...prev]);
      setSaveState("saved");
      toast.success("Password entry saved");
      return created;
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to save password entry.");
      return null;
    }
  }, []);

  const updateEntryImmediate = useCallback(async (id, patch) => {
    setEntries((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, ...patch, updated_at: new Date().toISOString() } : n
      )
    );
    try {
      setSaveState("saving");
      const updated = await passwordsController.update(id, patch);
      setEntries((prev) => prev.map((n) => (n.id === id ? updated : n)));
      setSaveState("saved");
      return updated;
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to update password entry.");
      return null;
    }
  }, []);

  const updateEntryDebounced = useCallback((id, patch, delayMs = 600) => {
    setEntries((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, ...patch, updated_at: new Date().toISOString() } : n
      )
    );
    setSaveState("saving");

    const existing = debounceTimers.current.get(id);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(async () => {
      debounceTimers.current.delete(id);
      try {
        const updated = await passwordsController.update(id, patch);
        setEntries((prev) => prev.map((n) => (n.id === id ? updated : n)));
        setSaveState("saved");
      } catch (err) {
        setSaveState("error");
        toast.error(err.message || "Autosave failed.");
      }
    }, delayMs);

    debounceTimers.current.set(id, timer);
  }, []);

  const togglePin = useCallback(
    async (entry) => {
      const next = !entry.is_pinned;
      await updateEntryImmediate(entry.id, {
        is_pinned: next,
        is_archived: next ? false : entry.is_archived,
      });
    },
    [updateEntryImmediate]
  );

  const toggleArchive = useCallback(
    async (entry) => {
      const next = !entry.is_archived;
      await updateEntryImmediate(entry.id, {
        is_archived: next,
        is_pinned: next ? false : entry.is_pinned,
      });
      toast.success(next ? "Moved to archive" : "Restored from archive");
    },
    [updateEntryImmediate]
  );

  const deleteEntry = useCallback(async (entry) => {
    const previous = entry;
    setEntries((prev) => prev.filter((n) => n.id !== entry.id));
    try {
      await passwordsController.remove(entry);
      toast.success("Moved to Recycle Bin (5-day recovery)");
    } catch (err) {
      setEntries((prev) => [previous, ...prev]);
      toast.error(err.message || "Failed to move to Recycle Bin.");
    }
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((n) => {
      if (viewMode === "archived" ? !n.is_archived : n.is_archived) return false;
      if (!q) return true;
      return (
        (n.title || "").toLowerCase().includes(q) ||
        (n.username || "").toLowerCase().includes(q) ||
        (n.website_url || "").toLowerCase().includes(q) ||
        (n.notes || "").toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      if (sortBy === "created") {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      return new Date(b.updated_at) - new Date(a.updated_at);
    });

    return list;
  }, [entries, searchQuery, viewMode, sortBy]);

  const pinnedEntries = useMemo(
    () => filteredEntries.filter((n) => n.is_pinned),
    [filteredEntries]
  );
  const regularEntries = useMemo(
    () => filteredEntries.filter((n) => !n.is_pinned),
    [filteredEntries]
  );

  return {
    entries,
    pinnedEntries,
    regularEntries,
    filteredEntries,
    isLoading,
    saveState,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    refreshEntries,
    createEntry,
    updateEntryImmediate,
    updateEntryDebounced,
    togglePin,
    toggleArchive,
    deleteEntry,
  };
}
