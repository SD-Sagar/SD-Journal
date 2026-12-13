/**
 * Storage optimization helpers for Personal Journal:
 * - Compacts TipTap JSON by stripping null/empty attrs & empty mark arrays
 * - Limits `content_text` preview to 200 characters (full text lives in `content_json`)
 * - Computes lightweight change signatures to skip redundant DB writes
 */

export function buildJournalPreviewText(fullText, maxLength = 200) {
  const cleaned = (fullText || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.slice(0, maxLength);
}

export function extractPlainTextFromDoc(docJson) {
  if (!docJson || typeof docJson !== "object") return "";
  const chunks = [];

  function walk(node) {
    if (!node) return;
    if (node.type === "text" && typeof node.text === "string") {
      chunks.push(node.text);
      return;
    }
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
      if (
        node.type === "paragraph" ||
        node.type === "heading" ||
        node.type === "blockquote" ||
        node.type === "listItem"
      ) {
        chunks.push("\n");
      }
    }
  }

  walk(docJson);
  return chunks.join("").trim();
}

export function compactTipTapJson(node) {
  if (!node || typeof node !== "object") return node;
  if (Array.isArray(node)) {
    return node.map(compactTipTapJson);
  }

  const next = {};
  for (const [key, val] of Object.entries(node)) {
    if (val === undefined || val === null) continue;

    if (key === "attrs" && typeof val === "object" && !Array.isArray(val)) {
      const cleanedAttrs = {};
      for (const [ak, av] of Object.entries(val)) {
        if (
          av !== undefined &&
          av !== null &&
          !(ak !== "sectionTitle" && av === "")
        ) {
          cleanedAttrs[ak] = av;
        }
      }
      if (Object.keys(cleanedAttrs).length > 0) {
        next.attrs = cleanedAttrs;
      }
      continue;
    }

    if (key === "marks" && Array.isArray(val)) {
      const cleanedMarks = val.map(compactTipTapJson).filter(Boolean);
      if (cleanedMarks.length > 0) {
        next.marks = cleanedMarks;
      }
      continue;
    }

    if (key === "content" && Array.isArray(val)) {
      next.content = val.map(compactTipTapJson);
      continue;
    }

    next[key] = val;
  }

  return next;
}

export function buildJournalWriteSignature({
  entry_date,
  title,
  mood,
  content_json,
  word_count,
}) {
  return JSON.stringify({
    entry_date,
    title: title || "",
    mood: mood || null,
    content_json,
    word_count: word_count || 0,
  });
}

export function isJournalPayloadEmpty({ title, mood, word_count }) {
  return !(title || "").trim() && !mood && (word_count || 0) === 0;
}
