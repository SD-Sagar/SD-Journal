"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { bookmarksController } from "@/modules/bookmarks/controllers/bookmarks-controller";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function useBookmarks({
  initialBookmarks = [],
  initialFolders = [],
}) {
  const [bookmarks, setBookmarks] = useState(
    () => getCachedValue("bookmarks")?.bookmarks ?? initialBookmarks
  );
  const [folders, setFolders] = useState(
    () => getCachedValue("bookmarks")?.folders ?? initialFolders
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState("all");
  const [selectedTag, setSelectedTag] = useState("all");
  const [sortBy, setSortBy] = useState("newest"); // "newest" | "oldest" | "title" | "favorites"

  useEffect(() => {
    setCachedValue("bookmarks", { bookmarks, folders });
  }, [bookmarks, folders]);

  const refreshAll = useCallback(async ({ silent = false } = {}) => {
    try {
      const data = await bookmarksController.loadAll();
      setBookmarks(data.bookmarks);
      setFolders(data.folders);
    } catch (err) {
      if (!silent) {
        toast.error(err.message || "Failed to refresh bookmarks.");
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    bookmarksController
      .loadAll()
      .then((data) => {
        if (!active) return;
        setBookmarks(data.bookmarks);
        setFolders(data.folders);
      })
      .catch(() => {});

    function onFocusOrVisible() {
      if (document.visibilityState !== "hidden") {
        refreshAll({ silent: true });
      }
    }

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-live-bookmarks")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookmarks" },
        () => refreshAll({ silent: true })
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookmark_folders" },
        () => refreshAll({ silent: true })
      )
      .subscribe();

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      supabase.removeChannel(channel);
    };
  }, [refreshAll]);

  const createBookmark = useCallback(async (input) => {
    const created = await bookmarksController.createBookmark(input);
    setBookmarks((prev) => [created, ...prev]);
    toast.success("Bookmark saved");
    return created;
  }, []);

  const updateBookmark = useCallback(async (id, input) => {
    const updated = await bookmarksController.updateBookmark(id, input);
    setBookmarks((prev) => prev.map((b) => (b.id === id ? updated : b)));
    toast.success("Bookmark updated");
    return updated;
  }, []);

  const toggleFavorite = useCallback(async (bookmark) => {
    const next = !bookmark.is_favorite;
    setBookmarks((prev) =>
      prev.map((b) => (b.id === bookmark.id ? { ...b, is_favorite: next } : b))
    );
    try {
      await bookmarksController.toggleFavorite(bookmark.id, next);
    } catch (err) {
      setBookmarks((prev) =>
        prev.map((b) =>
          b.id === bookmark.id ? { ...b, is_favorite: !next } : b
        )
      );
      toast.error(err.message || "Failed to update favorite.");
    }
  }, []);

  const deleteBookmark = useCallback(async (bookmark) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmark.id));
    try {
      await bookmarksController.removeBookmark(bookmark.id);
      toast.success("Moved to Recycle Bin (5-day recovery)");
    } catch (err) {
      setBookmarks((prev) => [bookmark, ...prev]);
      toast.error(err.message || "Failed to delete bookmark.");
    }
  }, []);

  const createFolder = useCallback(async (input) => {
    const created = await bookmarksController.createFolder(input);
    setFolders((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    );
    toast.success(`Folder "${created.name}" created`);
    return created;
  }, []);

  const deleteFolder = useCallback(
    async (folderId) => {
      await bookmarksController.removeFolder(folderId);
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      setBookmarks((prev) =>
        prev.map((b) =>
          b.folder_id === folderId ? { ...b, folder_id: null } : b
        )
      );
      if (selectedFolderId === folderId) setSelectedFolderId("all");
      toast.success("Folder moved to Recycle Bin (5-day recovery)");
    },
    [selectedFolderId]
  );

  const allTags = useMemo(() => {
    const set = new Set();
    for (const bm of bookmarks) {
      for (const t of bm.tags || []) {
        set.add(t);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookmarks.filter((bm) => {
      if (selectedFolderId === "unfiled" && bm.folder_id !== null) return false;
      if (
        selectedFolderId !== "all" &&
        selectedFolderId !== "unfiled" &&
        bm.folder_id !== selectedFolderId
      ) {
        return false;
      }
      if (selectedTag !== "all" && !(bm.tags || []).includes(selectedTag)) {
        return false;
      }
      if (!q) return true;
      return (
        (bm.title || "").toLowerCase().includes(q) ||
        (bm.description || "").toLowerCase().includes(q) ||
        (bm.url || "").toLowerCase().includes(q) ||
        (bm.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      if (sortBy === "favorites") {
        if (a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortBy === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      if (sortBy === "oldest") {
        return new Date(a.created_at) - new Date(b.created_at);
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });

    return list;
  }, [bookmarks, searchQuery, selectedFolderId, selectedTag, sortBy]);

  return {
    bookmarks,
    folders,
    allTags,
    filteredBookmarks,
    searchQuery,
    setSearchQuery,
    selectedFolderId,
    setSelectedFolderId,
    selectedTag,
    setSelectedTag,
    sortBy,
    setSortBy,
    refreshAll,
    createBookmark,
    updateBookmark,
    toggleFavorite,
    deleteBookmark,
    createFolder,
    deleteFolder,
  };
}
