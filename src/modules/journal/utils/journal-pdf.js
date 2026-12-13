import { generateHTML } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Typography from "@tiptap/extension-typography";
import TextAlign from "@tiptap/extension-text-align";
import { SentenceAttachment } from "@/modules/journal/editor/sentence-attachment-mark";
import { PageSectionAttributes } from "@/modules/journal/editor/page-section-extension";
import { EMPTY_JOURNAL_DOC } from "@/modules/journal/services/journal-service";
import { formatDiaryHeading } from "@/lib/utils/date";

export const PRINT_PAGE_HEIGHT_PX = 960; // 30 lines * 32px

function getPrintExtensions() {
  return [
    StarterKit.configure({ heading: { levels: [1, 2] } }),
    Underline,
    TextStyle,
    FontFamily,
    Typography,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    PageSectionAttributes,
    SentenceAttachment,
  ];
}

export function renderEntryContentToHtml(contentJson) {
  return generateHTML(contentJson || EMPTY_JOURNAL_DOC, getPrintExtensions());
}

/**
 * Measures how many 30-line (960px) pages an entry occupies at standard print width.
 */
export function measureHtmlPageCount(htmlString) {
  if (typeof document === "undefined") return 1;
  const probe = document.createElement("div");
  probe.style.position = "fixed";
  probe.style.left = "-99999px";
  probe.style.top = "0";
  probe.style.width = "680px";
  probe.style.visibility = "hidden";
  probe.style.fontFamily = "Georgia, Cambria, serif";
  probe.style.fontSize = "17px";
  probe.style.lineHeight = "32px";
  probe.className = "journal-prosemirror";
  probe.innerHTML = htmlString || "<p></p>";
  document.body.appendChild(probe);

  const height = probe.scrollHeight;
  document.body.removeChild(probe);
  return Math.max(1, Math.ceil(height / PRINT_PAGE_HEIGHT_PX));
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolvePrintedPageSections(
  htmlString,
  totalPages,
  baseTitle,
  baseMood
) {
  const result = new Map();
  if (typeof document === "undefined") {
    for (let p = 1; p <= totalPages; p++) {
      result.set(p, { title: baseTitle || "", mood: baseMood || null });
    }
    return result;
  }

  const probe = document.createElement("div");
  probe.style.position = "fixed";
  probe.style.left = "-99999px";
  probe.style.top = "0";
  probe.style.width = "652px";
  probe.style.visibility = "hidden";
  probe.style.fontFamily = "Georgia, Cambria, serif";
  probe.style.fontSize = "17px";
  probe.style.lineHeight = "32px";
  probe.className = "journal-prosemirror";
  probe.innerHTML = htmlString || "<p></p>";
  document.body.appendChild(probe);

  const probeRect = probe.getBoundingClientRect();
  const blocks = Array.from(probe.children).map((el) => ({
    relTop: el.getBoundingClientRect().top - probeRect.top,
    title: el.getAttribute("data-section-title"),
    mood: el.getAttribute("data-section-mood"),
  }));

  document.body.removeChild(probe);

  for (let p = 1; p <= totalPages; p++) {
    if (p === 1) {
      result.set(p, { title: baseTitle || "", mood: baseMood || null });
      continue;
    }

    const pageTopPx = (p - 1) * PRINT_PAGE_HEIGHT_PX;
    let effectiveTitle = baseTitle || "";
    let effectiveMood = baseMood || null;

    for (const b of blocks) {
      if (b.relTop <= pageTopPx + 12) {
        if (b.title !== null) effectiveTitle = b.title;
        if (b.mood !== null) {
          effectiveMood = b.mood === "none" ? null : b.mood;
        }
      }
    }

    result.set(p, { title: effectiveTitle, mood: effectiveMood });
  }

  return result;
}

/**
 * Opens an isolated print iframe with numbered 30-line diary pages for Save as PDF.
 */
export function printJournalPages({
  entryDate,
  title,
  mood,
  htmlString,
  fromPage,
  toPage,
  totalPages,
}) {
  const heading = formatDiaryHeading(entryDate);
  const safeFrom = Math.max(1, Math.min(fromPage, totalPages));
  const safeTo = Math.max(safeFrom, Math.min(toPage, totalPages));
  const pageSections = resolvePrintedPageSections(
    htmlString,
    totalPages,
    title,
    mood
  );

  const pagesMarkup = [];
  for (let p = safeFrom; p <= safeTo; p++) {
    const offset = (p - 1) * PRINT_PAGE_HEIGHT_PX;
    const sec = pageSections.get(p) || { title, mood };
    pagesMarkup.push(`
      <section class="diary-sheet">
        <header class="sheet-header">
          <div>
            <div class="sheet-eyebrow">${escapeHtml(heading.weekday)} · ${heading.year}</div>
            <h1 class="sheet-date">${escapeHtml(heading.monthDay)}</h1>
            ${
              sec.title
                ? `<div class="sheet-title">${escapeHtml(sec.title)}</div>`
                : ""
            }
          </div>
          <div class="sheet-meta">
            ${sec.mood ? `<span class="badge">${escapeHtml(sec.mood)}</span>` : ""}
            <span class="badge">Page ${p} of ${totalPages}</span>
          </div>
        </header>

        <div class="sheet-ruled-window">
          <div class="sheet-prose" style="margin-top: -${offset}px;">
            ${htmlString}
          </div>
        </div>

        <footer class="sheet-footer">
          <span>SD-Journal · ${escapeHtml(heading.short)}</span>
          <span>Page ${p} of ${totalPages}</span>
        </footer>
      </section>
    `);
  }

  const fullDoc = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>SD-Journal — ${escapeHtml(heading.full)}</title>
    <style>
      @page {
        size: auto;
        margin: 12mm;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        font-family: Georgia, Cambria, "Times New Roman", serif;
        color: #1b1917;
        background: #ffffff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .diary-sheet {
        width: 100%;
        max-width: 720px;
        margin: 0 auto;
        border: 1px solid #e6dfd5;
        border-radius: 12px;
        background: #fffdf8;
        overflow: hidden;
        page-break-after: always;
        break-after: page;
      }
      .diary-sheet:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .sheet-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        padding: 18px 24px 14px 44px;
        border-bottom: 1px solid #e6dfd5;
      }
      .sheet-eyebrow {
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 10px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: #6e655c;
      }
      .sheet-date {
        margin: 2px 0 0;
        font-size: 24px;
        line-height: 1.2;
      }
      .sheet-title {
        margin-top: 6px;
        font-size: 15px;
        font-weight: 600;
        color: #443d37;
      }
      .sheet-meta {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .badge {
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 11px;
        padding: 3px 9px;
        border: 1px solid #dfd6ca;
        border-radius: 999px;
        color: #443d37;
        background: #faf6ef;
      }
      .sheet-ruled-window {
        position: relative;
        height: ${PRINT_PAGE_HEIGHT_PX}px;
        overflow: hidden;
        padding: 0 24px 0 44px;
        background-image: linear-gradient(
          to bottom,
          transparent 31px,
          rgba(168, 150, 128, 0.25) 31px,
          rgba(168, 150, 128, 0.25) 32px
        );
        background-size: 100% 32px;
        border-left: 2px solid rgba(205, 118, 102, 0.25);
      }
      .sheet-prose {
        font-size: 17px;
        line-height: 32px;
      }
      .sheet-prose p,
      .sheet-prose h1,
      .sheet-prose h2,
      .sheet-prose li,
      .sheet-prose blockquote {
        margin: 0;
        padding: 0;
        line-height: 32px;
        min-height: 32px;
      }
      .sheet-prose h1 { font-size: 22px; font-weight: 700; }
      .sheet-prose h2 { font-size: 19px; font-weight: 600; }
      .sheet-prose ul, .sheet-prose ol { margin: 0; padding-left: 24px; }
      .sheet-prose blockquote {
        border-left: 3px solid #8b6f4e;
        padding-left: 14px;
        font-style: italic;
        color: #6e655c;
      }
      .sheet-prose hr {
        border: 0;
        height: 1px;
        margin: 15px 0 16px 0;
        background: #dfd6ca;
      }
      .sentence-photo-highlight {
        background: rgba(253, 224, 71, 0.35);
        border-bottom: 1.5px solid rgba(202, 138, 4, 0.65);
        padding: 0 2px;
        border-radius: 3px;
      }
      .sheet-footer {
        display: flex;
        justify-content: space-between;
        padding: 10px 24px 10px 44px;
        border-top: 1px solid #e6dfd5;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 11px;
        color: #6e655c;
      }
    </style>
  </head>
  <body>
    ${pagesMarkup.join("\n")}
  </body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(fullDoc);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      iframe.remove();
    }, 1500);
  }, 250);
}
