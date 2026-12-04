/**
 * Utilities for extracting plain text, counting words, and detecting
 * sentence boundaries and sentence-to-text mappings inside TipTap documents.
 */

export function countWords(text) {
  const cleaned = (text || "").trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Resolves a ProseMirror selection range to either the user's explicit selection
 * or the sentence surrounding the current caret inside the parent textblock.
 */
export function resolveSentenceRange(editor) {
  if (!editor) return null;
  const { state } = editor;
  const { selection } = state;

  if (!selection.empty) {
    const selectedText = state.doc
      .textBetween(selection.from, selection.to, " ")
      .trim();
    if (!selectedText) return null;
    return {
      from: selection.from,
      to: selection.to,
      text: selectedText,
    };
  }

  const { $from } = selection;
  const parentStart = $from.start();
  const blockText = $from.parent.textContent || "";
  if (!blockText.trim()) return null;

  const offsetInBlock = $from.parentOffset;

  let startOffset = offsetInBlock;
  while (startOffset > 0) {
    const ch = blockText[startOffset - 1];
    if (ch === "." || ch === "!" || ch === "?" || ch === "\n") {
      break;
    }
    startOffset--;
  }
  while (startOffset < blockText.length && /\s/.test(blockText[startOffset])) {
    startOffset++;
  }

  let endOffset = offsetInBlock;
  while (endOffset < blockText.length) {
    const ch = blockText[endOffset];
    endOffset++;
    if (ch === "." || ch === "!" || ch === "?" || ch === "\n") {
      break;
    }
  }
  while (endOffset > startOffset && /\s/.test(blockText[endOffset - 1])) {
    endOffset--;
  }

  if (endOffset <= startOffset) {
    return null;
  }

  const sentenceText = blockText.slice(startOffset, endOffset).trim();
  if (!sentenceText) return null;

  return {
    from: parentStart + startOffset,
    to: parentStart + endOffset,
    text: sentenceText,
  };
}

/**
 * Extracts a map of sentenceId -> concatenated text snippet from a TipTap JSON doc.
 */
export function extractSentenceTextMap(docJson) {
  const map = new Map();
  function walk(node) {
    if (!node) return;
    if (node.type === "text" && Array.isArray(node.marks)) {
      for (const mark of node.marks) {
        if (mark.type === "sentenceAttachment" && mark.attrs?.sentenceId) {
          const prev = map.get(mark.attrs.sentenceId) || "";
          map.set(mark.attrs.sentenceId, `${prev}${node.text || ""}`);
        }
      }
    }
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
    }
  }
  walk(docJson);
  return map;
}
