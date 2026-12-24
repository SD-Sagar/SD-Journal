"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { drawingsController } from "@/modules/drawings/controllers/drawings-controller";
import { drawingsService } from "@/modules/drawings/services/drawings-service";
import {
  createBlankDrawingPage,
  isDrawingEntryEmpty,
} from "@/modules/drawings/utils/drawing-engine";
import { summarizeDrawingEntryForSearch } from "@/modules/journal/utils/search-indexer";
import { useMidnightClock } from "@/modules/journal/hooks/use-midnight-clock";
import { getTodayDateString } from "@/lib/utils/date";
import { uploadImageToCloudinary } from "@/lib/cloudinary/client";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function useDrawings({
  initialDate,
  initialEntry,
  initialEntryDates = [],
  initialAssets = [],
}) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [entryMeta, setEntryMeta] = useState(() => {
    const cachedMeta = getCachedValue(`drawings:meta:${initialDate}`);
    if (cachedMeta !== undefined) return cachedMeta;
    return initialEntry
      ? {
          id: initialEntry.id,
          entry_date: initialEntry.entry_date,
          is_special: Boolean(initialEntry.is_special),
        }
      : null;
  });
  const [pages, setPages] = useState(() => {
    const cached = getCachedValue(`drawings:date:${initialDate}`);
    if (cached?.length) return cached;
    return initialEntry?.pages?.length
      ? initialEntry.pages
      : [createBlankDrawingPage()];
  });
  const [entryDates, setEntryDates] = useState(
    () => getCachedValue("drawings:dates") ?? initialEntryDates
  );
  const [savedAssets, setSavedAssets] = useState(
    () => getCachedValue("drawings:assets") ?? initialAssets
  );
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [saveState, setSaveState] = useState("idle");
  const [isMutatingMedia, setIsMutatingMedia] = useState(false);
  const [midnightPromptDate, setMidnightPromptDate] = useState(null);

  const autosaveTimerRef = useRef(null);
  const pendingSaveRef = useRef(null); // { targetDate, pages }
  const activeDateRef = useRef(initialDate);
  const entryMetaRef = useRef(entryMeta);
  const pagesRef = useRef(pages);
  const lastSavedSigRef = useRef(
    initialEntry?.pages ? JSON.stringify(initialEntry.pages) : null
  );

  useEffect(() => {
    activeDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    entryMetaRef.current = entryMeta;
    setCachedValue(`drawings:meta:${selectedDate}`, entryMeta);
  }, [selectedDate, entryMeta]);

  useEffect(() => {
    pagesRef.current = pages;
    setCachedValue(`drawings:date:${selectedDate}`, pages);
  }, [selectedDate, pages]);

  useEffect(() => {
    setCachedValue("drawings:dates", entryDates);
  }, [entryDates]);

  useEffect(() => {
    setCachedValue("drawings:assets", savedAssets);
  }, [savedAssets]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const persistPages = useCallback(async (targetDate, nextPages) => {
    const sig = isDrawingEntryEmpty(nextPages)
      ? null
      : JSON.stringify(nextPages);

    if (sig === lastSavedSigRef.current && sig !== null) {
      setSaveState("saved");
      return;
    }

    setSaveState("saving");
    try {
      const res = await drawingsController.saveDatePages(targetDate, nextPages);
      lastSavedSigRef.current = res.deleted ? null : sig;

      if (res.deleted) {
        if (activeDateRef.current === targetDate) {
          setEntryMeta(null);
        }
        setCachedValue(`drawings:meta:${targetDate}`, null);
        setEntryDates((prev) => prev.filter((d) => d.entry_date !== targetDate));
        setSaveState("idle");
      } else if (res.entry) {
        const nextMeta = {
          id: res.entry.id,
          entry_date: res.entry.entry_date,
          is_special: Boolean(res.entry.is_special),
        };
        if (activeDateRef.current === targetDate) {
          setEntryMeta(nextMeta);
        }
        setCachedValue(`drawings:meta:${targetDate}`, nextMeta);
        const summary = summarizeDrawingEntryForSearch(res.entry);
        setEntryDates((prev) => {
          const exists = prev.some((d) => d.entry_date === summary.entry_date);
          return exists
            ? prev.map((d) =>
                d.entry_date === summary.entry_date ? summary : d
              )
            : [summary, ...prev];
        });
        setSaveState("saved");
      }
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to save drawing.");
    }
  }, []);

  const flushPendingSave = useCallback(async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    await persistPages(pending.targetDate, pending.pages);
  }, [persistPages]);

  const scheduleAutosave = useCallback(
    (nextPages, delayMs = 1200) => {
      const targetDate = activeDateRef.current;
      pendingSaveRef.current = { targetDate, pages: nextPages };
      setSaveState("saving");

      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(async () => {
        autosaveTimerRef.current = null;
        const pending = pendingSaveRef.current;
        if (!pending || pending.targetDate !== targetDate) return;
        pendingSaveRef.current = null;
        await persistPages(targetDate, pending.pages);
      }, delayMs);
    },
    [persistPages]
  );

  const refreshEntryDates = useCallback(async () => {
    try {
      const dates = await drawingsController.loadEntryDates();
      setEntryDates(dates);
    } catch {
      // ignore silent refresh errors
    }
  }, []);

  const refreshSavedAssets = useCallback(async () => {
    try {
      const assets = await drawingsController.loadSavedAssets();
      setSavedAssets(assets);
    } catch {
      // ignore silent refresh errors
    }
  }, []);

  const reloadCurrentDate = useCallback(async () => {
    if (pendingSaveRef.current) return;
    try {
      const targetDate = activeDateRef.current;
      const loaded = await drawingsController.loadDate(targetDate);
      if (activeDateRef.current !== targetDate || pendingSaveRef.current) return;
      const nextMeta = loaded
        ? {
            id: loaded.id,
            entry_date: loaded.entry_date,
            is_special: Boolean(loaded.is_special),
          }
        : null;
      setEntryMeta(nextMeta);
      const nextPages = loaded?.pages?.length
        ? loaded.pages
        : [createBlankDrawingPage()];
      const sig = loaded ? JSON.stringify(nextPages) : null;
      if (sig !== lastSavedSigRef.current) {
        lastSavedSigRef.current = sig;
        setPages(nextPages);
      }
    } catch {
      // ignore background sync errors
    }
  }, []);

  const switchDate = useCallback(
    async (nextDate) => {
      if (!nextDate || nextDate === activeDateRef.current) return;
      await flushPendingSave();

      const cached = getCachedValue(`drawings:date:${nextDate}`);
      const cachedMeta = getCachedValue(`drawings:meta:${nextDate}`);
      setSelectedDate(nextDate);
      setMidnightPromptDate(null);
      setSaveState("idle");

      if (cachedMeta !== undefined) {
        setEntryMeta(cachedMeta);
      } else {
        setEntryMeta(null);
      }

      if (cached?.length) {
        lastSavedSigRef.current = isDrawingEntryEmpty(cached)
          ? null
          : JSON.stringify(cached);
        setPages(cached);
        setIsLoadingDate(false);
      } else {
        setIsLoadingDate(true);
      }

      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("date", nextDate);
        window.history.replaceState({}, "", url.toString());
      }

      try {
        const loaded = await drawingsController.loadDate(nextDate);
        if (activeDateRef.current !== nextDate || pendingSaveRef.current) {
          return;
        }
        const nextMeta = loaded
          ? {
              id: loaded.id,
              entry_date: loaded.entry_date,
              is_special: Boolean(loaded.is_special),
            }
          : null;
        setEntryMeta(nextMeta);
        setCachedValue(`drawings:meta:${nextDate}`, nextMeta);

        const nextPages = loaded?.pages?.length
          ? loaded.pages
          : [createBlankDrawingPage()];
        const sig = loaded ? JSON.stringify(nextPages) : null;
        setCachedValue(`drawings:date:${nextDate}`, nextPages);

        if (!cached || sig !== lastSavedSigRef.current) {
          lastSavedSigRef.current = sig;
          setPages(nextPages);
        }
      } catch (err) {
        if (!cached) {
          toast.error(err.message || "Failed to load drawing date.");
        }
      } finally {
        setIsLoadingDate(false);
      }
    },
    [flushPendingSave]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasExplicitDate = Boolean(params.get("date"));
    const localToday = getTodayDateString();

    const timer = setTimeout(() => {
      if (!hasExplicitDate && localToday !== initialDate) {
        switchDate(localToday);
      } else {
        reloadCurrentDate();
        refreshEntryDates();
        refreshSavedAssets();
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        flushPendingSave();
      } else if (document.visibilityState === "visible") {
        reloadCurrentDate();
        refreshEntryDates();
        refreshSavedAssets();
      }
    }
    function handleFocus() {
      reloadCurrentDate();
      refreshEntryDates();
      refreshSavedAssets();
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", flushPendingSave);
    window.addEventListener("focus", handleFocus);

    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-live-drawings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "drawing_entries" },
        () => {
          reloadCurrentDate();
          refreshEntryDates();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "drawing_assets" },
        () => refreshSavedAssets()
      )
      .subscribe();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", flushPendingSave);
      window.removeEventListener("focus", handleFocus);
      supabase.removeChannel(channel);
    };
  }, [
    flushPendingSave,
    reloadCurrentDate,
    refreshEntryDates,
    refreshSavedAssets,
  ]);

  const todayDate = useMidnightClock(
    useCallback(
      async (previousToday, newToday) => {
        await flushPendingSave();
        if (activeDateRef.current !== previousToday) return;

        if (isDrawingEntryEmpty(pagesRef.current)) {
          toast.info("Midnight passed — turned to today's blank drawing page.");
          await switchDate(newToday);
        } else {
          setMidnightPromptDate(newToday);
        }
      },
      [flushPendingSave, switchDate]
    )
  );

  const updatePages = useCallback(
    (updater, { immediate = false } = {}) => {
      const nextPages =
        typeof updater === "function" ? updater(pagesRef.current) : updater;
      pagesRef.current = nextPages;
      setPages(nextPages);

      if (immediate) {
        if (autosaveTimerRef.current) {
          clearTimeout(autosaveTimerRef.current);
          autosaveTimerRef.current = null;
        }
        pendingSaveRef.current = null;
        persistPages(activeDateRef.current, nextPages);
      } else {
        scheduleAutosave(nextPages);
      }
    },
    [persistPages, scheduleAutosave]
  );

  const savePaintingToCloudinary = useCallback(
    async ({ blob, title }) => {
      setIsMutatingMedia(true);
      try {
        const file = new File(
          [blob],
          `drawing-${activeDateRef.current}-${Date.now()}.png`,
          { type: blob.type || "image/png" }
        );
        const asset = await uploadImageToCloudinary(file, { scope: "drawings" });
        const saved = await drawingsController.savePaintedAsset({
          entry_date: activeDateRef.current,
          title: title || `Painting (${activeDateRef.current})`,
          ...asset,
        });
        setSavedAssets((prev) => [saved, ...prev]);
        toast.success("Painting saved to Cloudinary Drawing Archive");
        return saved;
      } catch (err) {
        toast.error(err.message || "Failed to save painting to Cloudinary.");
        return null;
      } finally {
        setIsMutatingMedia(false);
      }
    },
    []
  );

  const uploadDeviceBaseImage = useCallback(async (file) => {
    setIsMutatingMedia(true);
    try {
      const asset = await uploadImageToCloudinary(file, { scope: "drawings" });
      toast.success("Image loaded onto canvas");
      return {
        secure_url: asset.secure_url,
        cloudinary_public_id: asset.cloudinary_public_id,
        width: asset.width,
        height: asset.height,
      };
    } catch (err) {
      toast.error(err.message || "Failed to load image.");
      return null;
    } finally {
      setIsMutatingMedia(false);
    }
  }, []);

  const deleteSavedAsset = useCallback(async (asset) => {
    setSavedAssets((prev) => prev.filter((a) => a.id !== asset.id));
    try {
      await drawingsController.deleteSavedAsset(asset);
      toast.success("Painting moved to Recycle Bin (5-day recovery)");
    } catch (err) {
      setSavedAssets((prev) => [asset, ...prev]);
      toast.error(err.message || "Failed to move painting to Recycle Bin.");
    }
  }, []);

  const { previousWrittenDate, nextWrittenDate } = useMemo(() => {
    const written = entryDates
      .filter((d) => (d.element_count || 0) > 0 || (d.page_count || 0) > 1)
      .map((d) => d.entry_date)
      .sort();

    let prev = null;
    let next = null;
    for (const d of written) {
      if (d < selectedDate) prev = d;
      else if (d > selectedDate && !next) next = d;
    }
    return { previousWrittenDate: prev, nextWrittenDate: next };
  }, [entryDates, selectedDate]);

  const toggleSpecial = useCallback(async () => {
    await flushPendingSave();
    const current = entryMetaRef.current;
    if (!current?.id) {
      toast.info("Draw or add a title first before marking this day as Special.");
      return;
    }

    const targetDate = current.entry_date;
    const nextSpecial = !current.is_special;

    setEntryMeta((prev) =>
      prev && prev.id === current.id
        ? { ...prev, is_special: nextSpecial }
        : prev
    );
    setEntryDates((prev) =>
      prev.map((d) =>
        d.entry_date === targetDate ? { ...d, is_special: nextSpecial } : d
      )
    );

    try {
      const updated = await drawingsService.toggleSpecial(current.id, nextSpecial);
      if (activeDateRef.current === targetDate) {
        setEntryMeta({
          id: updated.id,
          entry_date: updated.entry_date,
          is_special: Boolean(updated.is_special),
        });
      }
      setEntryDates((prev) =>
        prev.map((d) =>
          d.entry_date === targetDate
            ? { ...d, is_special: Boolean(updated.is_special) }
            : d
        )
      );
      toast.success(
        updated.is_special
          ? "Marked drawing day as Special"
          : "Removed from Special Days"
      );
    } catch (err) {
      setEntryMeta((prev) =>
        prev && prev.id === current.id
          ? { ...prev, is_special: !nextSpecial }
          : prev
      );
      setEntryDates((prev) =>
        prev.map((d) =>
          d.entry_date === targetDate ? { ...d, is_special: !nextSpecial } : d
        )
      );
      toast.error(err.message || "Could not update Special status.");
    }
  }, [flushPendingSave]);

  return {
    todayDate,
    midnightPromptDate,
    dismissMidnightPrompt: () => setMidnightPromptDate(null),
    selectedDate,
    entryMeta,
    isSpecial: Boolean(entryMeta?.is_special),
    pages,
    entryDates,
    savedAssets,
    previousWrittenDate,
    nextWrittenDate,
    isLoadingDate,
    saveState,
    isMutatingMedia,
    switchDate,
    updatePages,
    flushPendingSave,
    toggleSpecial,
    savePaintingToCloudinary,
    uploadDeviceBaseImage,
    deleteSavedAsset,
    refreshEntryDates,
    reloadCurrentDate,
  };
}
