"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Typography from "@tiptap/extension-typography";
import {
  Bold,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Quote,
  Redo2,
  ScrollText,
  Type,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageLightbox } from "@/components/shared/image-lightbox";
import { SentenceAttachment } from "@/modules/journal/editor/sentence-attachment-mark";
import { SmartAutoCapitalize } from "@/modules/journal/editor/smart-auto-capitalize";
import { SentenceAttachDialog } from "@/modules/journal/components/sentence-attach-dialog";
import { JournalPhotosDrawer } from "@/modules/journal/components/journal-photos-drawer";
import { JournalPdfDialog } from "@/modules/journal/components/journal-pdf-dialog";
import {
  countWords,
  extractSentenceTextMap,
  resolveSentenceRange,
} from "@/modules/journal/utils/sentence-helper";
import { EMPTY_JOURNAL_DOC } from "@/modules/journal/services/journal-service";
import { formatDiaryHeading } from "@/lib/utils/date";
import { JOURNAL_FONT_OPTIONS } from "@/lib/utils/fonts";
import { cn } from "@/lib/utils/cn";

// 30 ruled lines * 32px line-height = 960px exact page height
const LINE_HEIGHT_PX = 32;
const LINES_PER_PAGE = 30;
const VIRTUAL_PAGE_HEIGHT = LINE_HEIGHT_PX * LINES_PER_PAGE;

const MOOD_OPTIONS = [
  { value: "none", label: "No mood tag" },
  { value: "Calm", label: "Calm" },
  { value: "Grateful", label: "Grateful" },
  { value: "Joyful", label: "Joyful" },
  { value: "Inspired", label: "Inspired" },
  { value: "Reflective", label: "Reflective" },
  { value: "Tired", label: "Tired" },
];

export function JournalBookEditor({
  selectedDate,
  initialPageMode = "first",
  entry,
  entryDates = [],
  attachments,
  attachmentsBySentence,
  previousWrittenDate,
  nextWrittenDate,
  saveState,
  isMutatingMedia,
  onScheduleAutosave,
  onFlushAutosave,
  onSaveImmediate,
  onAttachImages,
  onReplaceImage,
  onRemoveImage,
  onRelinkSentenceGroup,
  onTurnToDate,
}) {
  const [title, setTitle] = useState(entry?.title || "");
  const [mood, setMood] = useState(entry?.mood || "none");
  const [wordCount, setWordCount] = useState(entry?.word_count || 0);
  const [activeFontId, setActiveFontId] = useState("serif");
  const pendingFontRef = useRef(null);
  const titleRef = useRef(title);
  const moodRef = useRef(mood);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  // 30-line virtual pagination state
  const [pagedMode, setPagedMode] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const editorMeasureRef = useRef(null);
  const sheetRef = useRef(null);
  const appliedInitialModeRef = useRef(false);
  const currentPageRef = useRef(1);

  // Sentence-attachment modal, lightbox, photo drawer & PDF dialog state
  const [attachTarget, setAttachTarget] = useState(null);
  const [activeLightbox, setActiveLightbox] = useState(null); // { sentenceId, initialIndex }
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerGroups, setDrawerGroups] = useState([]);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfSnapshot, setPdfSnapshot] = useState(null);

  const heading = formatDiaryHeading(selectedDate);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  const triggerPageTurnAnimation = useCallback((direction) => {
    const el = sheetRef.current;
    if (!el) return;
    el.classList.remove("animate-page-turn-next", "animate-page-turn-prev");
    void el.offsetWidth;
    el.classList.add(
      direction === "prev"
        ? "animate-page-turn-prev"
        : "animate-page-turn-next"
    );
  }, []);

  const flipToPage = useCallback(
    (targetPage, direction) => {
      if (targetPage === currentPageRef.current) return;
      const dir =
        direction ||
        (targetPage > currentPageRef.current ? "next" : "prev");
      currentPageRef.current = targetPage;
      setCurrentPage(targetPage);
      triggerPageTurnAnimation(dir);
    },
    [triggerPageTurnAnimation]
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
      }),
      Underline,
      TextStyle,
      FontFamily,
      Typography,
      SmartAutoCapitalize,
      Placeholder.configure({
        placeholder:
          "Dear Diary — write freely about today. Select any text to change its font style, or highlight a sentence to bind photographs...",
      }),
      SentenceAttachment,
    ],
    content: entry?.content_json || EMPTY_JOURNAL_DOC,
    editorProps: {
      attributes: {
        class: "journal-prosemirror min-h-[960px]",
        spellcheck: "true",
        autocorrect: "on",
        autocapitalize: "sentences",
      },
    },
    onUpdate({ editor: ed }) {
      const json = ed.getJSON();
      const text = ed.getText();
      const wc = countWords(text);
      setWordCount(wc);
      const currentMood = moodRef.current;
      onScheduleAutosave({
        title: titleRef.current,
        mood: currentMood === "none" ? null : currentMood,
        content_json: json,
        content_text: text,
        word_count: wc,
      });
    },
    onBlur() {
      onFlushAutosave?.();
    },
  });

  // Sync external content only if entry.id appears while staying on same date
  const prevEntryIdRef = useRef(entry?.id || null);
  useEffect(() => {
    const nextId = entry?.id || null;
    if (editor && nextId !== prevEntryIdRef.current) {
      prevEntryIdRef.current = nextId;
      if (!editor.getText().trim() && entry?.content_json) {
        editor.commands.setContent(entry.content_json, false);
      }
    }
  }, [entry?.id, entry?.content_json, editor]);

  // Trigger initial book-turn animation when arriving from Prev/Next Date page flip
  useEffect(() => {
    if (initialPageMode === "last") {
      triggerPageTurnAnimation("prev");
    }
  }, [initialPageMode, triggerPageTurnAnimation]);

  // Measure prose height to compute exact 30-line virtual pages
  const recalculatePages = useCallback(() => {
    if (!editor) return;
    const el = editorMeasureRef.current;
    if (!el) return;
    const height = el.scrollHeight;
    const computed = Math.max(1, Math.ceil(height / VIRTUAL_PAGE_HEIGHT));
    setTotalPages(computed);

    if (!appliedInitialModeRef.current) {
      appliedInitialModeRef.current = true;
      if (initialPageMode === "last" && computed > 1) {
        currentPageRef.current = computed;
        setCurrentPage(computed);
        return;
      }
    }

    if (currentPageRef.current > computed) {
      currentPageRef.current = computed;
      setCurrentPage(computed);
    }
  }, [editor, initialPageMode]);

  useEffect(() => {
    if (!editor) return;
    const el = editorMeasureRef.current;
    if (!el) return;
    // Wait a frame so ProseMirror DOM content finishes laying out before measuring
    const rafId = requestAnimationFrame(() => {
      recalculatePages();
    });

    const observer = new ResizeObserver(() => {
      recalculatePages();
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [recalculatePages, editor]);

  // Auto-advance to Next Page while typing / pressing Enter past line 30,
  // and sync font dropdown to cursor/storedMarks position
  useEffect(() => {
    if (!editor) return;

    function getActiveFontFamily() {
      const stored = editor.state.storedMarks || [];
      const storedTextStyle = stored.find((m) => m.type.name === "textStyle");
      if (storedTextStyle) {
        return storedTextStyle.attrs?.fontFamily || "";
      }
      return editor.getAttributes("textStyle")?.fontFamily || "";
    }

    function handleSelectionChange() {
      const currentFamily = (getActiveFontFamily() || "").toLowerCase();
      const matchedFont = JOURNAL_FONT_OPTIONS.find(
        (f) => f.id !== "serif" && currentFamily.includes(f.matchToken)
      );
      setActiveFontId(matchedFont ? matchedFont.id : "serif");

      if (!pagedMode) return;
      const container = editorMeasureRef.current;
      if (!container) return;

      try {
        const { from } = editor.state.selection;
        const coords = editor.view.coordsAtPos(from);
        const containerRect = container.getBoundingClientRect();
        const relativeTop = coords.top - containerRect.top;
        if (relativeTop >= 0) {
          const caretPage = Math.max(
            1,
            Math.floor(relativeTop / VIRTUAL_PAGE_HEIGHT) + 1
          );
          if (caretPage !== currentPageRef.current) {
            setTotalPages((prevTotal) => Math.max(prevTotal, caretPage));
            flipToPage(caretPage);
          }
        }
      } catch {
        // Ignore transient coordinates during mount
      }
    }

    editor.on("selectionUpdate", handleSelectionChange);
    return () => editor.off("selectionUpdate", handleSelectionChange);
  }, [editor, pagedMode, flipToPage]);

  function handleTitleChange(nextTitle) {
    setTitle(nextTitle);
    if (!editor) return;
    onScheduleAutosave({
      title: nextTitle,
      mood: mood === "none" ? null : mood,
      content_json: editor.getJSON(),
      content_text: editor.getText(),
      word_count: wordCount,
    });
  }

  function handleMoodChange(nextMood) {
    setMood(nextMood);
    if (!editor) return;
    onSaveImmediate({
      title,
      mood: nextMood === "none" ? null : nextMood,
      content_json: editor.getJSON(),
      content_text: editor.getText(),
      word_count: wordCount,
    });
  }

  function applyFontToEditor(fontId) {
    if (!editor) return;
    const option = JOURNAL_FONT_OPTIONS.find((f) => f.id === fontId);
    if (!option) return;

    if (fontId === "serif") {
      editor.chain().focus().unsetFontFamily().run();
    } else {
      editor.chain().focus().setFontFamily(option.cssFamily).run();
    }
  }

  function handleFontChange(fontId) {
    setActiveFontId(fontId);
    pendingFontRef.current = fontId;
    applyFontToEditor(fontId);
  }

  function handleOpenAttachForSentence() {
    if (!editor) return;

    const existingMark = editor.getAttributes("sentenceAttachment");
    if (existingMark?.sentenceId) {
      setActiveLightbox({ sentenceId: existingMark.sentenceId, initialIndex: 0 });
      return;
    }

    const range = resolveSentenceRange(editor);
    if (!range) {
      toast.info("Write or select a sentence first, then attach photos.");
      return;
    }
    setAttachTarget(range);
  }

  async function handleConfirmSentenceUpload({ files, captions }) {
    if (!editor || !attachTarget) return;
    const sentenceId = attachTarget.existingSentenceId || crypto.randomUUID();

    editor
      .chain()
      .focus()
      .setTextSelection({ from: attachTarget.from, to: attachTarget.to })
      .setSentenceAttachment(sentenceId)
      .run();

    const json = editor.getJSON();
    const text = editor.getText();
    const wc = countWords(text);

    await onAttachImages({
      sentenceId,
      files,
      captions,
      currentDocSnapshot: {
        title,
        mood: mood === "none" ? null : mood,
        content_json: json,
        content_text: text,
        word_count: wc,
      },
    });
    setAttachTarget(null);
  }

  function removeSentenceMarkById(sentenceId) {
    if (!editor || !sentenceId) return;
    const { state, view } = editor;
    const markType = state.schema.marks.sentenceAttachment;
    if (!markType) return;

    let tr = state.tr;
    state.doc.descendants((node, pos) => {
      if (!node.isText) return;
      const matching = node.marks.find(
        (m) => m.type === markType && m.attrs?.sentenceId === sentenceId
      );
      if (matching) {
        tr = tr.removeMark(pos, pos + node.nodeSize, matching);
      }
    });

    if (tr.docChanged) {
      view.dispatch(tr);
      const json = editor.getJSON();
      const text = editor.getText();
      onSaveImmediate({
        title,
        mood: mood === "none" ? null : mood,
        content_json: json,
        content_text: text,
        word_count: countWords(text),
      });
    }
  }

  function handleEditorSurfaceClick(e) {
    const highlighted = e.target.closest("[data-sentence-id]");
    if (!highlighted) return;
    const sentenceId = highlighted.getAttribute("data-sentence-id");
    if (sentenceId) {
      setActiveLightbox({ sentenceId, initialIndex: 0 });
    }
  }

  // Build drawer grouping on demand when opening the Photo Counter drawer
  function buildDrawerGroups() {
    if (!editor) return [];
    const textMap = extractSentenceTextMap(editor.getJSON());
    const container = editorMeasureRef.current;
    const containerTop = container?.getBoundingClientRect().top ?? 0;

    const groups = [];
    for (const [sentenceId, imgs] of attachmentsBySentence.entries()) {
      const sentenceText = textMap.get(sentenceId) || "";
      const isOrphaned = !sentenceText.trim();
      let pageNumber = 1;

      if (!isOrphaned && container) {
        const spanEl = container.querySelector(
          `[data-sentence-id="${sentenceId}"]`
        );
        if (spanEl) {
          const topOffset = spanEl.getBoundingClientRect().top - containerTop;
          pageNumber = Math.max(
            1,
            Math.floor(topOffset / VIRTUAL_PAGE_HEIGHT) + 1
          );
        }
      }

      groups.push({
        sentenceId,
        text: sentenceText,
        pageNumber,
        isOrphaned,
        images: imgs,
      });
    }
    return groups;
  }

  function handleOpenPhotoDrawer() {
    setDrawerGroups(buildDrawerGroups());
    setDrawerOpen(true);
  }

  async function handleRelinkOrphan(oldSentenceId) {
    if (!editor) return;
    const range = resolveSentenceRange(editor);
    if (!range) {
      toast.info(
        "Click inside or select a sentence in your diary first, then click Link."
      );
      return;
    }

    const newSentenceId = crypto.randomUUID();
    editor
      .chain()
      .focus()
      .setTextSelection({ from: range.from, to: range.to })
      .setSentenceAttachment(newSentenceId)
      .run();

    const ok = await onRelinkSentenceGroup(oldSentenceId, newSentenceId);
    if (ok) {
      await onSaveImmediate({
        title,
        mood: mood === "none" ? null : mood,
        content_json: editor.getJSON(),
        content_text: editor.getText(),
        word_count: countWords(editor.getText()),
      });
      setDrawerGroups(buildDrawerGroups());
    }
  }

  function handleJumpToSentence(sentenceId) {
    const group = drawerGroups.find((g) => g.sentenceId === sentenceId);
    if (group?.pageNumber) {
      flipToPage(group.pageNumber);
    }
    setDrawerOpen(false);
  }

  // Book-style Prev / Next Page logic:
  // - Prev turns pages backward and crosses into previous written date (landing on its last page)
  // - Next turns pages forward and ONLY crosses into next date if that next date has written content
  const canGoPrevPage = currentPage > 1 || Boolean(previousWrittenDate);
  const canGoNextPage =
    currentPage < totalPages || Boolean(nextWrittenDate);

  function handlePrevPageClick() {
    if (currentPage > 1) {
      flipToPage(currentPage - 1, "prev");
    } else if (previousWrittenDate) {
      onTurnToDate(previousWrittenDate, "last");
    }
  }

  function handleNextPageClick() {
    if (currentPage < totalPages) {
      flipToPage(currentPage + 1, "next");
    } else if (nextWrittenDate) {
      onTurnToDate(nextWrittenDate, "first");
    }
  }

  const activeLightboxImages = activeLightbox?.sentenceId
    ? attachmentsBySentence.get(activeLightbox.sentenceId) || []
    : [];

  function handleOpenPdfDialog() {
    setPdfSnapshot({
      title,
      mood: mood === "none" ? null : mood,
      html: editor?.getHTML() || "<p></p>",
    });
    setPdfDialogOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* Physical Book Container (overflow-x-clip keeps position: sticky toolbar working!) */}
      <div
        ref={sheetRef}
        className="relative overflow-x-clip rounded-3xl border border-border bg-[var(--paper-bg)] shadow-[0_18px_48px_-24px_rgba(30,20,10,0.28)] dark:shadow-[0_0_40px_-14px_rgba(56,189,248,0.28)]"
      >
        {/* Subtle book-spine inner shadow on left */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-5 rounded-l-3xl bg-gradient-to-r from-[var(--paper-spine)] to-transparent"
          aria-hidden="true"
        />
        {/* Classic notebook vertical margin line on wider screens */}
        <div
          className="pointer-events-none absolute inset-y-0 left-12 hidden w-px bg-[var(--paper-margin)] md:block"
          aria-hidden="true"
        />

        {/* Diary Page Header */}
        <div className="relative rounded-t-3xl border-b border-border/80 px-4 py-4 sm:px-6 sm:py-5 md:pl-16 md:pr-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                {heading.weekday} · {heading.year}
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
                  {heading.monthDay}
                </h2>
                {pagedMode && totalPages > 1 && (
                  <span className="font-serif text-xs text-muted-foreground">
                    · Page {currentPage} of {totalPages}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Select value={mood} onValueChange={handleMoodChange}>
                <SelectTrigger className="h-8 w-32 sm:w-36 bg-background/70 text-xs">
                  <SelectValue placeholder="Mood" />
                </SelectTrigger>
                <SelectContent>
                  {MOOD_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Badge variant="outline" className="bg-background/70">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </Badge>

              {/* Clickable Photo Counter Drawer Trigger */}
              <button
                type="button"
                onClick={handleOpenPhotoDrawer}
                title="Open page photographs drawer"
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-900 transition hover:bg-amber-500/25 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-100 dark:hover:bg-sky-400/25 cursor-pointer"
              >
                <Camera className="h-3 w-3" />
                <span>
                  {attachments.length}{" "}
                  {attachments.length === 1 ? "photo" : "photos"}
                </span>
              </button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenPdfDialog}
                title="Save entry as PDF"
                className="h-7 px-2.5 text-xs bg-background/70"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>PDF</span>
              </Button>

              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground min-w-[58px] justify-end">
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving
                  </>
                ) : saveState === "saved" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-sky-400" />
                    Saved
                  </>
                ) : null}
              </span>
            </div>
          </div>

          <Input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Give today's page a chapter title (optional)..."
            className="mt-3 border-0 bg-transparent px-0 font-serif text-lg font-medium shadow-none placeholder:text-muted-foreground/60 focus-visible:ring-0"
          />

          {/* Top Page Navigation Strip (always reachable at top too!) */}
          {pagedMode && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={!canGoPrevPage}
                onClick={handlePrevPageClick}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev Page
              </Button>
              <span className="font-serif text-xs font-medium text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={!canGoNextPage}
                onClick={handleNextPageClick}
              >
                Next Page
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* Sticky Writing, Undo/Redo, Inline Font-Style & Sentence-Attachment Toolbar */}
        {editor && (
          <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-1.5 border-b border-border/80 bg-card/95 px-3 py-2 backdrop-blur-md lg:top-0 sm:px-4 md:pl-16 md:pr-8">
            <div className="flex flex-wrap items-center gap-0.5 sm:gap-1">
              <ToolbarButton
                active={false}
                disabled={!editor.can().undo()}
                onClick={() => editor.chain().focus().undo().run()}
                label="Undo"
              >
                <Undo2 className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={false}
                disabled={!editor.can().redo()}
                onClick={() => editor.chain().focus().redo().run()}
                label="Redo"
              >
                <Redo2 className="h-4 w-4" />
              </ToolbarButton>

              <div className="mx-0.5 h-4 w-px bg-border sm:mx-1" />

              {/* Inline Font Style Picker (only affects selected or newly typed text) */}
              <Select value={activeFontId} onValueChange={handleFontChange}>
                <SelectTrigger
                  className="h-8 w-28 sm:w-36 bg-card/80 text-xs"
                  title="Font for selected or upcoming text"
                >
                  <Type className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <SelectValue placeholder="Font" />
                </SelectTrigger>
                <SelectContent
                  onCloseAutoFocus={(e) => {
                    e.preventDefault();
                    if (pendingFontRef.current) {
                      const chosen = pendingFontRef.current;
                      pendingFontRef.current = null;
                      applyFontToEditor(chosen);
                    } else {
                      editor.commands.focus();
                    }
                  }}
                >
                  {JOURNAL_FONT_OPTIONS.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      <span style={{ fontFamily: f.cssFamily }}>{f.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="mx-0.5 h-4 w-px bg-border sm:mx-1" />

              <ToolbarButton
                active={editor.isActive("bold")}
                onClick={() => editor.chain().focus().toggleBold().run()}
                label="Bold"
              >
                <Bold className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={editor.isActive("italic")}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                label="Italic"
              >
                <Italic className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={editor.isActive("underline")}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                label="Underline"
              >
                <UnderlineIcon className="h-4 w-4" />
              </ToolbarButton>
              <div className="mx-0.5 hidden h-4 w-px bg-border sm:block sm:mx-1" />
              <ToolbarButton
                active={editor.isActive("heading", { level: 2 })}
                onClick={() =>
                  editor.chain().focus().toggleHeading({ level: 2 }).run()
                }
                label="Section Heading"
              >
                <Heading2 className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={editor.isActive("bulletList")}
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                label="Bullet List"
              >
                <List className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={editor.isActive("orderedList")}
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                label="Numbered List"
              >
                <ListOrdered className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                active={editor.isActive("blockquote")}
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                label="Quote"
              >
                <Quote className="h-4 w-4" />
              </ToolbarButton>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenAttachForSentence}
                className="h-8 px-2.5 text-xs border-amber-400/70 bg-amber-50/80 text-amber-950 hover:bg-amber-100 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-100 dark:hover:bg-sky-500/25"
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="sm:hidden">Photo</span>
                <span className="hidden sm:inline">
                  Attach Photos to Sentence
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPagedMode((v) => !v)}
                title={
                  pagedMode
                    ? "Switch to continuous scroll view"
                    : "Switch to 30-line physical page view"
                }
                className="h-8 px-2 text-xs text-muted-foreground"
              >
                {pagedMode ? (
                  <>
                    <BookOpen className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">30-Line Page</span>
                  </>
                ) : (
                  <>
                    <ScrollText className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Scroll</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Floating Selection Menu (appears near highlighted text, away from mobile OS popup) */}
        {editor && (
          <BubbleMenu
            editor={editor}
            options={{ placement: "bottom", offset: 10 }}
            shouldShow={({ state }) => !state.selection.empty}
            className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-popover/95 p-1 text-popover-foreground shadow-lg backdrop-blur-md"
          >
            <ToolbarButton
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
              label="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              label="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              label="Underline"
            >
              <UnderlineIcon className="h-3.5 w-3.5" />
            </ToolbarButton>
            <div className="mx-0.5 h-4 w-px bg-border" />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleOpenAttachForSentence}
              className="h-7 gap-1 px-2 text-xs"
            >
              <Camera className="h-3.5 w-3.5" />
              Attach Photo
            </Button>
          </BubbleMenu>
        )}

        {/* Ruled Diary Writing Surface — Exact 32px Line Grid, 30 Lines Per Page */}
        <div
          className="journal-paper relative px-4 py-0 sm:px-6 md:pl-16 md:pr-10"
          onClick={handleEditorSurfaceClick}
        >
          <div
            className={cn(pagedMode && "overflow-hidden")}
            style={
              pagedMode ? { height: `${VIRTUAL_PAGE_HEIGHT}px` } : undefined
            }
          >
            <div
              ref={editorMeasureRef}
              style={
                pagedMode
                  ? {
                      transform: `translateY(-${
                        (currentPage - 1) * VIRTUAL_PAGE_HEIGHT
                      }px)`,
                    }
                  : undefined
              }
            >
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>

        {/* Book Page Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-3xl border-t border-border/80 bg-muted/25 px-4 py-3 sm:px-6 md:pl-16 md:pr-8">
          <p className="text-xs text-muted-foreground">
            Keep writing past line 30 to turn to the next page automatically, or
            click any{" "}
            <span className="sentence-photo-highlight px-1">
              highlighted sentence
            </span>{" "}
            for photos.
          </p>

          {pagedMode ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canGoPrevPage}
                onClick={handlePrevPageClick}
                title={
                  currentPage > 1
                    ? "Previous page"
                    : previousWrittenDate
                    ? `Turn back to ${previousWrittenDate}`
                    : "Beginning of diary"
                }
              >
                <ChevronLeft className="h-4 w-4" />
                Prev Page
              </Button>
              <span className="min-w-[88px] text-center font-serif text-xs font-medium text-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canGoNextPage}
                onClick={handleNextPageClick}
                title={
                  currentPage < totalPages
                    ? "Next page"
                    : nextWrittenDate
                    ? `Turn forward to ${nextWrittenDate}`
                    : "No later entries written yet"
                }
              >
                Next Page
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <span className="font-serif text-xs text-muted-foreground">
              {totalPages} {totalPages === 1 ? "page" : "pages"} (30 lines/page)
            </span>
          )}
        </div>
      </div>

      {/* Attach Photos to Sentence Dialog */}
      <SentenceAttachDialog
        open={Boolean(attachTarget)}
        onOpenChange={(open) => {
          if (!open) setAttachTarget(null);
        }}
        sentenceText={attachTarget?.text || ""}
        isUploading={isMutatingMedia}
        onConfirmUpload={handleConfirmSentenceUpload}
      />

      {/* Page Photographs Drawer */}
      <JournalPhotosDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        entryHeading={heading.full}
        groups={drawerGroups}
        isMutating={isMutatingMedia}
        onOpenLightbox={(sentenceId, index) => {
          setDrawerOpen(false);
          setActiveLightbox({ sentenceId, initialIndex: index });
        }}
        onJumpToSentence={handleJumpToSentence}
        onRelinkOrphan={handleRelinkOrphan}
        onDeleteImage={async (img) => {
          const remaining =
            (attachmentsBySentence.get(img.sentence_id)?.length || 1) - 1;
          const ok = await onRemoveImage(img);
          if (ok) {
            if (remaining <= 0) {
              removeSentenceMarkById(img.sentence_id);
            }
            setDrawerGroups((prev) =>
              prev
                .map((g) =>
                  g.sentenceId === img.sentence_id
                    ? {
                        ...g,
                        images: g.images.filter((i) => i.id !== img.id),
                      }
                    : g
                )
                .filter((g) => g.images.length > 0)
            );
          }
        }}
      />

      {/* PDF Save / Print Dialog */}
      <JournalPdfDialog
        open={pdfDialogOpen}
        onOpenChange={setPdfDialogOpen}
        currentDate={selectedDate}
        currentPage={currentPage}
        currentTotalPages={totalPages}
        currentEntrySnapshot={pdfSnapshot}
        entryDates={entryDates}
      />

      {/* Sentence Photo Lightbox */}
      <ImageLightbox
        key={activeLightbox?.sentenceId || "closed"}
        open={Boolean(activeLightbox)}
        onClose={() => setActiveLightbox(null)}
        images={activeLightboxImages}
        initialIndex={activeLightbox?.initialIndex || 0}
        title={`Memories for ${heading.short}`}
        isMutating={isMutatingMedia}
        onAddImages={async (files) => {
          if (!activeLightbox?.sentenceId || !editor) return;
          await onAttachImages({
            sentenceId: activeLightbox.sentenceId,
            files,
            currentDocSnapshot: {
              title,
              mood: mood === "none" ? null : mood,
              content_json: editor.getJSON(),
              content_text: editor.getText(),
              word_count: wordCount,
            },
          });
        }}
        onReplaceImage={onReplaceImage}
        onRemoveImage={async (img) => {
          const remainingCount = activeLightboxImages.length - 1;
          const ok = await onRemoveImage(img);
          if (ok && remainingCount <= 0 && activeLightbox?.sentenceId) {
            removeSentenceMarkById(activeLightbox.sentenceId);
            setActiveLightbox(null);
          }
        }}
      />
    </div>
  );
}

function ToolbarButton({ active, disabled = false, onClick, label, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg text-sm transition cursor-pointer disabled:pointer-events-none disabled:opacity-40",
        active
          ? "bg-primary text-primary-foreground shadow-xs"
          : "text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}
