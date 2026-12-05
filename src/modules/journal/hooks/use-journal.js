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

export function useJournal({
  initialDate,
  initialEntry,
  initialAttachments = [],
  initialEntryDates = [],
}) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [entry, setEntry] = useState(initialEntry);
  const [attachments, setAttachments] = useState(initialAttachments);
  const [entryDates, setEntryDates] = useState(initialEntryDates);
  const [isLoadingDate, setIsLoadingDate] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveState, setSaveState] = useState("idle");
  const [isMutatingMedia, setIsMutatingMedia] = useState(false);
  const [initialPageMode, setInitialPageMode] = useState("first");
  const [midnightPromptDate, setMidnightPromptDate] = useState(null);
  const [remoteSyncVersion, setRemoteSyncVersion] = useState(0);

  const autosaveTimerRef = useRef(null);
  const pendingDraftRef = useRef(null); // { targetDate, payload }
  const activeDateRef = useRef(initialDate);
  const entryRef = useRef(initialEntry);
  const lastLocalSaveAtRef = useRef(initialEntry?.updated_at || null);
  const lastPersistedSigRef = useRef(
    initialEntry
      ? buildJournalWriteSignature({
          entry_date: initialEntry.entry_date,
          title: initialEntry.title,
          mood: initialEntry.mood,
          content_json: compactTipTapJson(initialEntry.content_json),
          word_count: initialEntry.word_count,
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
        const summary = {
          id: saved.id,
          entry_date: saved.entry_date,
          title: saved.title,
          mood: saved.mood,
          word_count: saved.word_count,
        };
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
    async (nextDate, { pageMode = "first" } = {}) => {
      if (!nextDate) return;
      if (nextDate === activeDateRef.current) {
        setInitialPageMode(pageMode);
        return;
      }

      await flushPendingSave();

      setIsLoadingDate(true);
      setInitialPageMode(pageMode);
      setSelectedDate(nextDate);
      setMidnightPromptDate(null);
      setSaveState("idle");

      try {
        const { entry: loadedEntry, attachments: loadedAtts } =
          await journalController.loadDate(nextDate);
        lastLocalSaveAtRef.current = loadedEntry?.updated_at || null;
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
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          url.searchParams.set("date", nextDate);
          window.history.replaceState({}, "", url.toString());
        }
      } catch (err) {
        toast.error(err.message || "Failed to load diary entry.");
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
    const localToday = getTodayDateString();

    const timer = setTimeout(() => {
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

  return {
    todayDate,
    midnightPromptDate,
    dismissMidnightPrompt: () => setMidnightPromptDate(null),
    selectedDate,
    initialPageMode,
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
    switchDate,
    saveEntryImmediate,
    scheduleAutosave,
    flushPendingSave,
    attachImagesToSentence,
    replaceSentenceImage,
    removeSentenceImage,
    relinkSentenceGroup,
    refreshEntryDates,
    reloadCurrentDate,
  };
}
