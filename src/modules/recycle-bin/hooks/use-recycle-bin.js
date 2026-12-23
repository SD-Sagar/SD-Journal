"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { recycleBinController } from "@/modules/recycle-bin/controllers/recycle-bin-controller";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function useRecycleBin(initialItems = []) {
  const [items, setItems] = useState(
    () => getCachedValue("recycle-bin") ?? initialItems
  );
  const [filterKind, setFilterKind] = useState("all"); // "all" | "note" | "bookmark" | "folder"
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    setCachedValue("recycle-bin", items);
  }, [items]);

  const refresh = useCallback(async () => {
    try {
      const data = await recycleBinController.loadTrashed();
      setItems(data);
    } catch (err) {
      toast.error(err.message || "Failed to refresh Recycle Bin.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    recycleBinController
      .loadTrashed()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const restoreItem = useCallback(async (item) => {
    setIsMutating(true);
    try {
      await recycleBinController.restore(item);
      setItems((prev) => prev.filter((i) => i.uid !== item.uid));
      toast.success(`Restored "${item.title}"`);
    } catch (err) {
      toast.error(err.message || "Could not restore item.");
    } finally {
      setIsMutating(false);
    }
  }, []);

  const deleteForever = useCallback(async (item) => {
    setIsMutating(true);
    try {
      await recycleBinController.deleteForever(item);
      setItems((prev) => prev.filter((i) => i.uid !== item.uid));
      toast.success("Deleted permanently");
    } catch (err) {
      toast.error(err.message || "Failed to delete permanently.");
    } finally {
      setIsMutating(false);
    }
  }, []);

  const emptyBin = useCallback(async () => {
    setIsMutating(true);
    try {
      await recycleBinController.emptyAll(items);
      setItems([]);
      toast.success("Recycle Bin emptied");
    } catch (err) {
      toast.error(err.message || "Failed to empty Recycle Bin.");
    } finally {
      setIsMutating(false);
    }
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filterKind === "all") return items;
    return items.filter((i) => i.kind === filterKind);
  }, [items, filterKind]);

  return {
    items,
    filteredItems,
    filterKind,
    setFilterKind,
    isMutating,
    refresh,
    restoreItem,
    deleteForever,
    emptyBin,
  };
}
