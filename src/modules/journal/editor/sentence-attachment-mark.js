import { Mark, mergeAttributes } from "@tiptap/core";

/**
 * Custom TipTap Mark associating a persistent UUID (`sentenceId`) with a
 * sentence or phrase so attached photographs remain linked across edits,
 * reloads, and JSON export/restore.
 */
export const SentenceAttachment = Mark.create({
  name: "sentenceAttachment",

  inclusive: false,

  spanning: true,

  addAttributes() {
    return {
      sentenceId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-sentence-id"),
        renderHTML: (attributes) => {
          if (!attributes.sentenceId) return {};
          return {
            "data-sentence-id": attributes.sentenceId,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-sentence-id]",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        class: "sentence-photo-highlight",
        title: "Click to view sentence photographs",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setSentenceAttachment:
        (sentenceId) =>
        ({ commands }) =>
          commands.setMark(this.name, { sentenceId }),
      unsetSentenceAttachment:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
