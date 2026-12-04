/**
 * Shared font choices for Personal Journal (inline per-selection/typing)
 * and Sticky Notes (per-note typography).
 */
export const JOURNAL_FONT_OPTIONS = [
  {
    id: "serif",
    label: "Diary Serif",
    matchToken: "lora",
    cssFamily: "var(--font-lora), Georgia, serif",
  },
  {
    id: "sans",
    label: "Clean Sans",
    matchToken: "geist-sans",
    cssFamily: "var(--font-geist-sans), system-ui, sans-serif",
  },
  {
    id: "handwriting",
    label: "Handwritten",
    matchToken: "caveat",
    cssFamily: "var(--font-caveat), cursive",
  },
  {
    id: "editorial",
    label: "Editorial",
    matchToken: "playfair",
    cssFamily: "var(--font-playfair), Georgia, serif",
  },
  {
    id: "mono",
    label: "Typewriter",
    matchToken: "geist-mono",
    cssFamily: "var(--font-geist-mono), monospace",
  },
];

export const STICKY_NOTE_FONT_CLASSES = {
  sans: "font-sans",
  serif: "font-serif",
  mono: "font-mono",
  handwriting: "font-[family-name:var(--font-caveat)] text-lg leading-snug",
  editorial: "font-[family-name:var(--font-playfair)]",
};
