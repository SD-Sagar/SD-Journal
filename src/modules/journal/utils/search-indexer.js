/**
 * Lightweight search & summary indexers for multi-page Personal Journal entries
 * and multi-page Drawing Archive entries.
 * Strips heavy content_json / vector stroke payloads so cached search lists stay compact.
 */

function normalizeMood(mood) {
  if (!mood || mood === "none") return null;
  return String(mood).trim() || null;
}

/**
 * Extracts per-page/per-section titles and moods from a `journal_entries` row.
 * Page 1 comes from `entry.title` / `entry.mood`; Page 2+ come from block
 * `sectionTitle` / `sectionMood` attributes inside `entry.content_json`.
 */
export function extractJournalPageSections(entry) {
  if (!entry) return [];

  const baseTitle = (entry.title || "").trim();
  const baseMood = normalizeMood(entry.mood);
  const blocks = Array.isArray(entry.content_json?.content)
    ? entry.content_json.content
    : [];

  const sections = [];

  // Always check block-anchored sections (Page 2+)
  const extraSections = [];
  blocks.forEach((node, blockIndex) => {
    const st =
      typeof node?.attrs?.sectionTitle === "string"
        ? node.attrs.sectionTitle.trim()
        : "";
    const sm = normalizeMood(node?.attrs?.sectionMood);
    if (st || sm) {
      extraSections.push({
        blockIndex,
        title: st,
        mood: sm,
      });
    }
  });

  if (baseTitle || baseMood || extraSections.length === 0) {
    sections.push({
      sectionNumber: 1,
      blockIndex: -1,
      title: baseTitle,
      mood: baseMood,
    });
  } else if (Number(entry.word_count || 0) > 0) {
    sections.push({
      sectionNumber: 1,
      blockIndex: -1,
      title: "",
      mood: null,
    });
  }

  extraSections.forEach((sec, idx) => {
    sections.push({
      sectionNumber: sections.length + 1,
      blockIndex: sec.blockIndex,
      title: sec.title,
      mood: sec.mood,
      sectionOrder: idx + 2,
    });
  });

  return sections;
}

export function summarizeJournalEntryForSearch(entry) {
  if (!entry) return null;
  return {
    id: entry.id,
    entry_date: entry.entry_date,
    title: entry.title || "",
    mood: normalizeMood(entry.mood),
    word_count: entry.word_count || 0,
    is_special: Boolean(entry.is_special),
    page_sections: extractJournalPageSections(entry),
  };
}

/**
 * Extracts lightweight per-page summaries (title, mood, stroke count)
 * from a `drawing_entries` row without retaining heavy stroke geometry.
 */
export function extractDrawingPageSummaries(entry) {
  if (!entry) return [];
  const pages = Array.isArray(entry.pages) ? entry.pages : [];
  if (pages.length === 0) {
    return [
      {
        pageIndex: 0,
        pageNumber: 1,
        title: "",
        mood: null,
        strokeCount: 0,
      },
    ];
  }

  return pages.map((page, idx) => ({
    pageIndex: idx,
    pageNumber: idx + 1,
    title: (page?.title || "").trim(),
    mood: normalizeMood(page?.mood),
    strokeCount: Array.isArray(page?.elements) ? page.elements.length : 0,
  }));
}

export function summarizeDrawingEntryForSearch(entry) {
  if (!entry) return null;
  const pageSummaries = extractDrawingPageSummaries(entry);
  return {
    id: entry.id,
    entry_date: entry.entry_date,
    page_count: entry.page_count || pageSummaries.length || 1,
    element_count: entry.element_count || 0,
    is_special: Boolean(entry.is_special),
    updated_at: entry.updated_at || null,
    page_summaries: pageSummaries,
  };
}
