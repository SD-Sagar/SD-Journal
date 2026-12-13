import { TextSelection } from "@tiptap/pm/state";
import { findWrapping } from "@tiptap/pm/transform";

/**
 * Smart Blockquote toggle that respects partial text selections inside a
 * paragraph: splits out ONLY the selected text into its own blockquote instead
 * of wrapping unselected sentences before/after it.
 */
export function toggleSmartBlockquote(editor) {
  if (!editor) return;

  if (editor.isActive("blockquote")) {
    editor.chain().focus().lift("blockquote").run();
    return;
  }

  const { state, view } = editor;
  const { selection, schema } = state;
  const { from, to, empty } = selection;

  if (empty) {
    editor.chain().focus().toggleBlockquote().run();
    return;
  }

  const { $from, $to } = selection;
  const sameParagraph =
    $from.sameParent($to) && $from.parent.type.name === "paragraph";

  if (!sameParagraph) {
    editor.chain().focus().toggleBlockquote().run();
    return;
  }

  const hasPrefix = $from.parentOffset > 0;
  const hasSuffix = $to.parentOffset < $to.parent.content.size;

  if (!hasPrefix && !hasSuffix) {
    editor.chain().focus().toggleBlockquote().run();
    return;
  }

  const blockquoteType = schema.nodes.blockquote;
  if (!blockquoteType) return;

  const tr = state.tr;

  // Split trailing text first so `from` offset remains valid
  if (hasSuffix) {
    tr.split(to);
  }
  if (hasPrefix) {
    tr.split(from);
  }

  const mappedFrom = hasPrefix ? tr.mapping.map(from, 1) : from;
  const mappedTo = tr.mapping.map(to, -1);

  const range = tr.doc.resolve(mappedFrom).blockRange(tr.doc.resolve(mappedTo));
  if (range) {
    const wrapping = findWrapping(range, blockquoteType);
    if (wrapping) {
      tr.wrap(range, wrapping);
      const selStart = tr.mapping.map(mappedFrom, 1);
      const selEnd = tr.mapping.map(mappedTo, -1);
      tr.setSelection(TextSelection.create(tr.doc, selStart, selEnd));
      view.dispatch(tr);
      view.focus();
      return;
    }
  }

  editor.chain().focus().toggleBlockquote().run();
}

/**
 * Clears inline text formatting marks (bold, italic, underline, strike, font)
 * while preserving `sentenceAttachment` photo marks.
 */
export function clearTextFormattingPreservingPhotos(editor) {
  if (!editor) return;
  editor
    .chain()
    .focus()
    .unsetBold()
    .unsetItalic()
    .unsetUnderline()
    .unsetStrike()
    .unsetFontFamily()
    .run();
}
