import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

/**
 * Tier-1 lightweight prose helper:
 * - Auto-capitalizes the first letter of a block or after `. `, `! `, `? `
 * - Auto-capitalizes standalone English pronoun "i" -> "I" when followed by space/apostrophe
 */
export const SmartAutoCapitalize = Extension.create({
  name: "smartAutoCapitalize",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("smartAutoCapitalize"),
        props: {
          handleTextInput(view, from, to, text) {
            if (!text || text.length !== 1) return false;

            const { state } = view;
            const $from = state.doc.resolve(from);
            if ($from.parent.type.spec.code) return false;

            const textBefore = $from.parent.textBetween(
              0,
              $from.parentOffset,
              undefined,
              "\ufffc"
            );

            // 1. Capitalize standalone lowercase "i" when typing space or apostrophe
            if (
              (text === " " || text === "'") &&
              /(?:^|\s)i$/.test(textBefore)
            ) {
              const iPos = from - 1;
              const tr = state.tr
                .insertText("I", iPos, from)
                .insertText(text, from, to);
              view.dispatch(tr);
              return true;
            }

            // 2. Capitalize lowercase letter at start of block or after [.!?] + whitespace
            if (/^[a-z]$/.test(text)) {
              const atParagraphStart = textBefore.length === 0;
              const afterSentenceEnd = /[.!?]\s+$/.test(textBefore);

              if (atParagraphStart || afterSentenceEnd) {
                const tr = state.tr.insertText(text.toUpperCase(), from, to);
                view.dispatch(tr);
                return true;
              }
            }

            return false;
          },
        },
      }),
    ];
  },
});
