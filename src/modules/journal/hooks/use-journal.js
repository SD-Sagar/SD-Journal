"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { journalController } from "@/modules/journal/controllers/journal-controller";
import { EMPTY_JOURNAL_DOC } from "@/modules/journal/services/journal-service";
import { uploadImageToCloudinary } from "@/lib/cloudinary/client";
import { useMidnightClock } from "@/modules/journal/hooks/use-midnight-clock";
import { getTodayDateString } from "@/lib/utils/date";
import {
  buildJournalWriteSignature,
  compactTipTapJson,
  isJournalPayloadEmpty,
} from "@/modules/journal/utils/storage-optimizer";
import { summarizeJournalEntryForSearch } from "@/modules/journal/utils/search-indexer";
import { journalService } from "@/modules/journal/services/journal-service";
import { getCachedValue, setCachedValue } from "@/lib/cache/client-cache";

export function useJournal({
  initialDate,
  initialEntry,
  initialAttachments = [],
  initialEntryDates = [],
}) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [entry, setEntry] = useState(
    () => getCachedValue(`journal:date:${initialDate}`)?.entry ?? initialEntry
  );
  const [attachments, setAttachments] = useState(
    () =>
      getCachedValue(`journal:date:${initialDate}`)?.attachments ??
      initialAttachments
  );
  const [entryDates, setEntryDates] = useState(
    () => getCachedValue("journal:dates") ?? initialEntryDates
  );
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveState, setSaveState] = useState("idle");
  const [isMutatingMedia, setIsMutatingMedia] = useState(false);
  const [initialPageMode, setInitialPageMode] = useState("first");
  const [pageJumpRequest, setPageJumpRequest] = useState(null);
  const [midnightPromptDate, setMidnightPromptDate] = useState(null);
  const [remoteSyncVersion, setRemoteSyncVersion] = useState(0);

  const autosaveTimerRef = useRef(null);
  const pendingDraftRef = useRef(null); // { targetDate, payload }
  const activeDateRef = useRef(initialDate);
  const entryRef = useRef(entry);
  const lastLocalSaveAtRef = useRef(entry?.updated_at || null);
  const lastPersistedSigRef = useRef(
    entry
      ? buildJournalWriteSignature({
          entry_date: entry.entry_date,
          title: entry.title,
          mood: entry.mood,
          content_json: compactTipTapJson(entry.content_json),
          word_count: entry.word_count,
        })
      : null
  );

  useEffect(() => {
    activeDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    entryRef.current = entry;
  }, [entry]);

  useEffect(() => {
    setCachedValue(`journal:date:${selectedDate}`, { entry, attachments });
  }, [selectedDate, entry, attachments]);

  useEffect(() => {
    setCachedValue("journal:dates", entryDates);
  }, [entryDates]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const persistForDate = useCallback(async (targetDate, payload, { force = false } = {}) => {
    const currentEntry =
      activeDateRef.current === targetDate ? entryRef.current : null;
    const nextTitle = payload.title ?? currentEntry?.title ?? "";
    const nextMood =
      payload.mood !== undefined ? payload.mood : currentEntry?.mood ?? null;
    const nextJson = compactTipTapJson(
      payload.content_json ?? currentEntry?.content_json ?? EMPTY_JOURNAL_DOC
    );
    const nextText = payload.content_text ?? currentEntry?.content_text ?? "";
    const nextWordCount = payload.word_count ?? currentEntry?.word_count ?? 0;

    // Skip or remove completely empty rows (unless photos are attached)
    if (
      !force &&
      isJournalPayloadEmpty({
        title: nextTitle,
        mood: nextMood,
        word_count: nextWordCount,
      })
    ) {
      if (!currentEntry?.id) {
        setSaveState("idle");
        return null;
      }

      try {
        setSaveState("saving");
        const deleted = await journalController.deleteEntryIfEmpty(
          currentEntry.id
        );
        if (deleted) {
          lastPersistedSigRef.current = null;
          if (activeDateRef.current === targetDate) {
            setEntry(null);
          }
          setEntryDates((prev) =>
            prev.filter((d) => d.entry_date !== targetDate)
          );
          setSaveState("idle");
          return null;
        }
      } catch {
        // Fall through to normal upsert if empty cleanup didn't apply
      }
    }

    const sig = buildJournalWriteSignature({
      entry_date: targetDate,
      title: nextTitle,
      mood: nextMood,
      content_json: nextJson,
      word_count: nextWordCount,
    });

    if (!force && sig === lastPersistedSigRef.current) {
      setSaveState("saved");
      return currentEntry;
    }

    setSaveState("saving");
    try {
      const saved = await journalController.saveEntry({
        entry_date: targetDate,
        title: nextTitle,
        mood: nextMood,
        content_json: nextJson,
        content_text: nextText,
        word_count: nextWordCount,
      });

      lastLocalSaveAtRef.current = saved.updated_at;
      lastPersistedSigRef.current = sig;

      if (activeDateRef.current === targetDate) {
        setEntry(saved);
      }
      setSaveState("saved");
      setEntryDates((prev) => {
        const summary = summarizeJournalEntryForSearch(saved);
        const exists = prev.some((d) => d.entry_date === saved.entry_date);
        return exists
          ? prev.map((d) => (d.entry_date === saved.entry_date ? summary : d))
          : [summary, ...prev];
      });
      return saved;
    } catch (err) {
      setSaveState("error");
      toast.error(err.message || "Failed to save diary entry.");
      return null;
    }
  }, []);

  const flushPendingSave = useCallback(async () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (!pending) return null;
    pendingDraftRef.current = null;
    return persistForDate(pending.targetDate, pending.payload);
  }, [persistForDate]);

  const flushKeepaliveOnHide = useCallback(() => {
    const pending = pendingDraftRef.current;
    if (!pending) return;

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    const currentEntry =
      activeDateRef.current === pending.targetDate ? entryRef.current : null;

    const body = {
      entry_date: pending.targetDate,
      title: pending.payload.title ?? currentEntry?.title ?? "",
      mood:
        pending.payload.mood !== undefined
          ? pending.payload.mood
          : currentEntry?.mood ?? null,
      content_json:
        pending.payload.content_json ??
        currentEntry?.content_json ??
        EMPTY_JOURNAL_DOC,
      content_text:
        pending.payload.content_text ?? currentEntry?.content_text ?? "",
      word_count: pending.payload.word_count ?? currentEntry?.word_count ?? 0,
    };

    pendingDraftRef.current = null;

    try {
      fetch("/api/journal/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Fallback handled if page remains alive
    }
  }, []);

  const refreshEntryDates = useCallback(async () => {
    try {
      const dates = await journalController.loadEntryDates();
      setEntryDates(dates);
    } catch {
      // ignore silent refresh errors
    }
  }, []);

  const reloadCurrentDate = useCallback(async ({ showSpinner = false } = {}) => {
    // Never overwrite unsaved local edits while user is mid-keystroke
    if (pendingDraftRef.current) return;

    if (showSpinner) setIsSyncing(true);
    try {
      const targetDate = activeDateRef.current;
      const { entry: loadedEntry, attachments: loadedAtts } =
        await journalController.loadDate(targetDate);

      if (activeDateRef.current !== targetDate || pendingDraftRef.current) {
        return;
      }

      const prevUpdated = entryRef.current?.updated_at || null;
      const nextUpdated = loadedEntry?.updated_at || null;
      const hasRemoteChange =
        nextUpdated !== prevUpdated &&
        nextUpdated !== lastLocalSaveAtRef.current;

      setEntry(loadedEntry);
      setAttachments(loadedAtts || []);

      if (hasRemoteChange) {
        lastLocalSaveAtRef.current = nextUpdated;
        lastPersistedSigRef.current = loadedEntry
          ? buildJournalWriteSignature({
              entry_date: loadedEntry.entry_date,
              title: loadedEntry.title,
              mood: loadedEntry.mood,
              content_json: compactTipTapJson(loadedEntry.content_json),
              word_count: loadedEntry.word_count,
            })
          : null;
        setRemoteSyncVersion((v) => v + 1);
      }
    } catch (err) {
      if (showSpinner) {
        toast.error(err.message || "Failed to sync diary entry.");
      }
    } finally {
      if (showSpinner) setIsSyncing(false);
    }
  }, []);

  const switchDate = useCallback(
    async (nextDate, { pageMode = "first", blockIndex = null } = {}) => {
      if (!nextDate) return;
      const effectiveMode =
        typeof blockIndex === "number" ? `block:${blockIndex}` : pageMode;

      if (nextDate === activeDateRef.current) {
        setInitialPageMode(effectiveMode);
        if (typeof blockIndex === "number") {
          setPageJumpRequest({ blockIndex, token: Date.now() });
        }
        return;
      }

      await flushPendingSave();

      const cached = getCachedValue(`journal:date:${nextDate}`);
      setInitialPageMode(effectiveMode);
      if (typeof blockIndex === "number") {
        setPageJumpRequest({ blockIndex, token: Date.now() });
      }
      setSelectedDate(nextDate);
      setMidnightPromptDate(null);
      setSaveState("idle");

      if (cached) {
        lastLocalSaveAtRef.current = cached.entry?.updated_at || null;
        lastPersistedSigRef.current = cached.entry
          ? buildJournalWriteSignature({
              entry_date: cached.entry.entry_date,
              title: cached.entry.title,
              mood: cached.entry.mood,
              content_json: compactTipTapJson(cached.entry.content_json),
              word_count: cached.entry.word_count,
            })
          : null;
        setEntry(cached.entry || null);
        setAttachments(cached.attachments || []);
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
        const { entry: loadedEntry, attachments: loadedAtts } =
          await journalController.loadDate(nextDate);
        if (activeDateRef.current !== nextDate || pendingDraftRef.current) {
          return;
        }
        setCachedValue(`journal:date:${nextDate}`, {
          entry: loadedEntry,
          attachments: loadedAtts || [],
        });

        const prevUpdated = entryRef.current?.updated_at || null;
        const nextUpdated = loadedEntry?.updated_at || null;
        const hasRemoteDiff =
          !cached ||
          nextUpdated !== prevUpdated ||
          (loadedAtts?.length || 0) !== (cached.attachments?.length || 0);

        if (hasRemoteDiff) {
          lastLocalSaveAtRef.current = nextUpdated;
          lastPersistedSigRef.current = loadedEntry
            ? buildJournalWriteSignature({
                entry_date: loadedEntry.entry_date,
                title: loadedEntry.title,
                mood: loadedEntry.mood,
                content_json: compactTipTapJson(loadedEntry.content_json),
                word_count: loadedEntry.word_count,
              })
            : null;
          setEntry(loadedEntry);
          setAttachments(loadedAtts || []);
          if (cached && nextUpdated !== prevUpdated) {
            setRemoteSyncVersion((v) => v + 1);
          }
        }
      } catch (err) {
        if (!cached) {
          toast.error(err.message || "Failed to load diary entry.");
        }
      } finally {
        setIsLoadingDate(false);
      }
    },
    [flushPendingSave]
  );

  // Sync local device date & fetch latest DB state on mount (fixes UTC server drift
  // and stale Next.js router/PWA snapshots across PC & Mobile)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasExplicitDate = Boolean(params.get("date"));
    const blockParam = params.get("block");
    const parsedBlock =
      blockParam !== null && /^-?\d+$/.test(blockParam)
        ? Number(blockParam)
        : null;
    const localToday = getTodayDateString();

    const timer = setTimeout(() => {
      if (parsedBlock !== null) {
        setInitialPageMode(`block:${parsedBlock}`);
        setPageJumpRequest({ blockIndex: parsedBlock, token: Date.now() });
      }
      if (!hasExplicitDate && localToday !== initialDate) {
        switchDate(localToday, { pageMode: "first" });
      } else {
        reloadCurrentDate();
        refreshEntryDates();
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Flush pending mobile/desktop edits on hide/close, and re-sync on return/focus
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        flushKeepaliveOnHide();
      } else if (document.visibilityState === "visible") {
        reloadCurrentDate();
        refreshEntryDates();
      }
    }

    function handleFocus() {
      reloadCurrentDate();
      refreshEntryDates();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", flushKeepaliveOnHide);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", flushKeepaliveOnHide);
      window.removeEventListener("focus", handleFocus);
    };
  }, [flushKeepaliveOnHide, reloadCurrentDate, refreshEntryDates]);

  // Live Supabase Realtime listener (when enabled in Supabase publication)
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("sd-journal-live-entries")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_entries" },
        () => {
          reloadCurrentDate();
          refreshEntryDates();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_image_attachments" },
        () => {
          reloadCurrentDate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [reloadCurrentDate, refreshEntryDates]);

  // Smart & accurate local midnight rollover
  const todayDate = useMidnightClock(
    useCallback(
      async (previousToday, newToday) => {
        await flushPendingSave();

        if (activeDateRef.current !== previousToday) {
          return;
        }

        const currentText = (entryRef.current?.content_text || "").trim();
        const currentTitle = (entryRef.current?.title || "").trim();
        const isUntouched =
          !currentText && !currentTitle && !pendingDraftRef.current;

        if (isUntouched) {
          toast.info("Midnight passed — turned to today's new diary page.");
          await switchDate(newToday, { pageMode: "first" });
        } else {
          setMidnightPromptDate(newToday);
        }
      },
      [flushPendingSave, switchDate]
    )
  );

  const saveEntryImmediate = useCallback(
    async (payload) => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      pendingDraftRef.current = null;
      return persistForDate(activeDateRef.current, payload);
    },
    [persistForDate]
  );

  const scheduleAutosave = useCallback(
    (draftPatch, delayMs = 1500) => {
      const targetDate = activeDateRef.current;
      pendingDraftRef.current = { targetDate, payload: draftPatch };
      setSaveState("saving");

      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

      autosaveTimerRef.current = setTimeout(async () => {
        autosaveTimerRef.current = null;
        const pending = pendingDraftRef.current;
        if (!pending || pending.targetDate !== targetDate) return;
        pendingDraftRef.current = null;
        await persistForDate(targetDate, pending.payload);
      }, delayMs);
    },
    [persistForDate]
  );

  const attachImagesToSentence = useCallback(
    async ({ sentenceId, files, currentDocSnapshot, captions = [] }) => {
      if (!files?.length) return [];
      setIsMutatingMedia(true);
      try {
        let ensuredEntry = entryRef.current;
        if (!ensuredEntry || currentDocSnapshot) {
          ensuredEntry = await saveEntryImmediate(currentDocSnapshot || {});
          if (!ensuredEntry) return [];
        }

        const existingForSentence = attachments.filter(
          (a) => a.sentence_id === sentenceId
        );
        let nextOrder = existingForSentence.length;

        const createdList = [];
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const asset = await uploadImageToCloudinary(file, {
            scope: "journal",
          });
          const created = await journalController.addAttachment({
            journal_entry_id: ensuredEntry.id,
            sentence_id: sentenceId,
            ...asset,
            caption: captions[i] || "",
            sort_order: nextOrder++,
          });
          createdList.push(created);
        }

        setAttachments((prev) => [...prev, ...createdList]);
        toast.success(
          createdList.length === 1
            ? "Photo attached to sentence"
            : `${createdList.length} photos attached to sentence`
        );
        return createdList;
      } catch (err) {
        toast.error(err.message || "Failed to attach photos.");
        return [];
      } finally {
        setIsMutatingMedia(false);
      }
    },
    [attachments, saveEntryImmediate]
  );

  const replaceSentenceImage = useCallback(async (attachment, file) => {
    setIsMutatingMedia(true);
    try {
      const asset = await uploadImageToCloudinary(file, { scope: "journal" });
      const updated = await journalController.replaceAttachment(
        attachment.id,
        asset
      );
      setAttachments((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a))
      );
      toast.success("Photograph replaced");
      return updated;
    } catch (err) {
      toast.error(err.message || "Failed to replace photograph.");
      return null;
    } finally {
      setIsMutatingMedia(false);
    }
  }, []);

  const removeSentenceImage = useCallback(async (attachment) => {
    setIsMutatingMedia(true);
    try {
      await journalController.removeAttachment(attachment);
      setAttachments((prev) => prev.filter((a) => a.id !== attachment.id));
      toast.success("Photograph removed");
      return true;
    } catch (err) {
      toast.error(err.message || "Failed to remove photograph.");
      return false;
    } finally {
      setIsMutatingMedia(false);
    }
  }, []);

  const relinkSentenceGroup = useCallback(
    async (oldSentenceId, newSentenceId) => {
      if (!entryRef.current?.id) return false;
      setIsMutatingMedia(true);
      try {
        await journalController.relinkSentence(
          oldSentenceId,
          newSentenceId,
          entryRef.current.id
        );
        setAttachments((prev) =>
          prev.map((a) =>
            a.sentence_id === oldSentenceId
              ? { ...a, sentence_id: newSentenceId }
              : a
          )
        );
        toast.success("Photos linked to the selected sentence");
        return true;
      } catch (err) {
        toast.error(err.message || "Failed to re-link photos.");
        return false;
      } finally {
        setIsMutatingMedia(false);
      }
    },
    []
  );

  const attachmentsBySentence = useMemo(() => {
    const map = new Map();
    for (const att of attachments) {
      const list = map.get(att.sentence_id) || [];
      list.push(att);
      map.set(att.sentence_id, list);
    }
    return map;
  }, [attachments]);

  const { previousWrittenDate, nextWrittenDate } = useMemo(() => {
    const written = entryDates
      .filter(
        (d) => (d.word_count || 0) > 0 || (d.title || "").trim().length > 0
      )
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
    const current = entryRef.current;
    if (!current?.id) {
      toast.info("Write on this page first before marking it as Special.");
      return;
    }

    const targetDate = current.entry_date;
    const nextSpecial = !current.is_special;

    setEntry((prev) =>
      prev && prev.id === current.id ? { ...prev, is_special: nextSpecial } : prev
    );
    setEntryDates((prev) =>
      prev.map((d) =>
        d.entry_date === targetDate ? { ...d, is_special: nextSpecial } : d
      )
    );

    try {
      const updated = await journalService.toggleSpecial(current.id, nextSpecial);
      if (activeDateRef.current === targetDate) {
        setEntry((prev) =>
          prev && prev.id === updated.id
            ? { ...prev, is_special: updated.is_special }
            : prev
        );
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
          ? "Marked as Special Day"
          : "Removed from Special Days"
      );
    } catch (err) {
      setEntry((prev) =>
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
    initialPageMode,
    pageJumpRequest,
    remoteSyncVersion,
    entry,
    attachments,
    attachmentsBySentence,
    entryDates,
    previousWrittenDate,
    nextWrittenDate,
    isLoadingDate,
    isSyncing,
    saveState,
    isMutatingMedia,
    isSpecial: Boolean(entry?.is_special),
    switchDate,
    saveEntryImmediate,
    scheduleAutosave,
    flushPendingSave,
    toggleSpecial,
    attachImagesToSentence,
    replaceSentenceImage,
    removeSentenceImage,
    relinkSentenceGroup,
    refreshEntryDates,
    reloadCurrentDate,
  };
}
