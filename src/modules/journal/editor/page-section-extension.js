import { Extension } from "@tiptap/core";

/**
 * Adds content-anchored `sectionTitle` and `sectionMood` attributes to
 * top-level paragraphs/headings so per-page titles and moods within the same
 * day stay accurate across different screen widths (PC vs Mobile).
 */
export const PageSectionAttributes = Extension.create({
  name: "pageSectionAttributes",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          sectionTitle: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-section-title") || null,
            renderHTML: (attrs) =>
              attrs.sectionTitle
                ? { "data-section-title": attrs.sectionTitle }
                : {},
          },
          sectionMood: {
            default: null,
            parseHTML: (el) => el.getAttribute("data-section-mood") || null,
            renderHTML: (attrs) =>
              attrs.sectionMood
                ? { "data-section-mood": attrs.sectionMood }
                : {},
          },
        },
      },
    ];
  },
});

/**
 * Resolves the active Title, Mood, and top anchor block position for a given
 * visual page (`1..totalPages`) by inspecting rendered block positions.
 */
export function resolvePageSectionState({
  editor,
  pageNumber,
  containerEl,
  pageHeight,
  baseTitle,
  baseMood,
}) {
  if (!editor || pageNumber <= 1 || !containerEl) {
    return {
      title: baseTitle || "",
      mood: baseMood || "none",
      anchorPos: null,
    };
  }

  const pageTopPx = (pageNumber - 1) * pageHeight;
  const containerRect = containerEl.getBoundingClientRect();

  let anchorPos = null;
  let anchorIndex = -1;
  const blocks = [];

  editor.state.doc.forEach((node, offset, index) => {
    blocks.push({ node, pos: offset, index });
  });

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (
      b.node.type.name !== "paragraph" &&
      b.node.type.name !== "heading"
    ) {
      continue;
    }

    try {
      const coords = editor.view.coordsAtPos(b.pos + 1);
      const relTop = coords.top - containerRect.top;
      if (relTop >= pageTopPx - 8) {
        anchorPos = b.pos;
        anchorIndex = i;
        break;
      }
    } catch {
      // Ignore transient DOM layout misses
    }
  }

  // Fallback to last textblock if the final page only holds trailing lines
  if (anchorIndex === -1) {
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (
        blocks[i].node.type.name === "paragraph" ||
        blocks[i].node.type.name === "heading"
      ) {
        anchorPos = blocks[i].pos;
        anchorIndex = i;
        break;
      }
    }
  }

  let effectiveTitle = baseTitle || "";
  let effectiveMood = baseMood || "none";

  const limit = anchorIndex >= 0 ? anchorIndex : blocks.length - 1;
  for (let i = 0; i <= limit; i++) {
    const attrs = blocks[i].node.attrs || {};
    if (typeof attrs.sectionTitle === "string") {
      effectiveTitle = attrs.sectionTitle;
    }
    if (typeof attrs.sectionMood === "string") {
      effectiveMood = attrs.sectionMood || "none";
    }
  }

  return {
    title: effectiveTitle,
    mood: effectiveMood,
    anchorPos,
  };
}

/**
 * Updates `sectionTitle` or `sectionMood` on the target block position inside TipTap
 * without affecting Page 1's base title/mood.
 */
export function setBlockSectionAttr(editor, blockPos, patch) {
  if (!editor || blockPos === null || blockPos === undefined) return false;
  const node = editor.state.doc.nodeAt(blockPos);
  if (!node) return false;

  const tr = editor.state.tr.setNodeMarkup(blockPos, undefined, {
    ...node.attrs,
    ...patch,
  });
  editor.view.dispatch(tr);
  return true;
}
