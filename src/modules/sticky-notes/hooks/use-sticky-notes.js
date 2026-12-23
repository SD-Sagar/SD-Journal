"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { stickyNotesController } from "@/modules/sticky-notes/controllers/sticky-notes-controller";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function useStickyNotes(initialNotes = []) {
  const [notes, setNotes] = useState(
    () => getCachedValue("sticky-notes") ?? initialNotes
  );
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("active"); // "active" | "archived"
  const [sortBy, setSortBy] = useState("updated"); // "updated" | "created" | "title"
  const [saveState, setSaveState] = useState("idle"); // "idle" | "saving" | "saved" | "error"
  const debounceTimers = useRef(new Map());

  useEffect(() => {
    setCachedValue("sticky-notes", notes);
  }, [notes]);

  const refreshNotes = useCallback(async ({ silent = false } = {}) => {
    if (debounceTimers.current.size > 0) return;
    try {
      if (!silent) setIsLoading(true);
      const data = await stickyNotesController.loadNotes();
      if (debounceTimers.current.size === 0) {
        setNotes(data);
      }
    } catch (err) {
      if (!silent) {
        toast.error(err.message || "Failed to load sticky notes.");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    stickyNotesController
      .loadNotes()
      .then((data) => {
        if (active && debounceTimers.current.size === 0) {
          setNotes(data);
        }
      })
      .catch(() => {});

    function onFocusOrVisible() {
      if (document.visibilityState !== "hidden") {
        refreshNotes({ silent: true });
      }
    }

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-live-notes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sticky_notes" },
        () => {
          refreshNotes({ silent: true });
        }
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
  }, [refreshNotes]);

  const createNote = useCallback(async (input) => {
    try {
      setSaveState("saving");
      const created = await stickyNotesController.create(input);
      setNotes((prev) => [created, ...prev]);
      setSaveState("saved");
      toast.success("Note created");
      return created;
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to create note.");
      return null;
    }
  }, []);

  const updateNoteImmediate = useCallback(async (id, patch) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, ...patch, updated_at: new Date().toISOString() } : n
      )
    );
    try {
      setSaveState("saving");
      const updated = await stickyNotesController.update(id, patch);
      setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      setSaveState("saved");
      return updated;
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to save note.");
      return null;
    }
  }, []);

  const updateNoteDebounced = useCallback(
    (id, patch, delayMs = 550) => {
      // Optimistic local state update right away
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, ...patch, updated_at: new Date().toISOString() }
            : n
        )
      );
      setSaveState("saving");

      const existing = debounceTimers.current.get(id);
      if (existing) clearTimeout(existing);

      const timer = setTimeout(async () => {
        debounceTimers.current.delete(id);
        try {
          const updated = await stickyNotesController.update(id, patch);
          setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
          setSaveState("saved");
        } catch (err) {
          setSaveState("error");
          toast.error(err.message || "Autosave failed.");
        }
      }, delayMs);

      debounceTimers.current.set(id, timer);
    },
    []
  );

  const togglePin = useCallback(
    async (note) => {
      const next = !note.is_pinned;
      await updateNoteImmediate(note.id, {
        is_pinned: next,
        is_archived: next ? false : note.is_archived,
      });
    },
    [updateNoteImmediate]
  );

  const toggleArchive = useCallback(
    async (note) => {
      const next = !note.is_archived;
      await updateNoteImmediate(note.id, {
        is_archived: next,
        is_pinned: next ? false : note.is_pinned,
      });
      toast.success(next ? "Moved to archive" : "Restored from archive");
    },
    [updateNoteImmediate]
  );

  const deleteNote = useCallback(async (note) => {
    const previous = note;
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    try {
      await stickyNotesController.remove(note);
      toast.success("Moved to Recycle Bin (5-day recovery)");
    } catch (err) {
      setNotes((prev) => [previous, ...prev]);
      toast.error(err.message || "Failed to delete note.");
    }
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (viewMode === "archived" ? !n.is_archived : n.is_archived) return false;
      if (!q) return true;
      return (
        (n.title || "").toLowerCase().includes(q) ||
        (n.content || "").toLowerCase().includes(q)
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
  }, [notes, searchQuery, viewMode, sortBy]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => n.is_pinned),
    [filteredNotes]
  );
  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !n.is_pinned),
    [filteredNotes]
  );

  return {
    notes,
    pinnedNotes,
    regularNotes,
    filteredNotes,
    isLoading,
    saveState,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    refreshNotes,
    createNote,
    updateNoteImmediate,
    updateNoteDebounced,
    togglePin,
    toggleArchive,
    deleteNote,
  };
}
