export const NOTE_COLOR_PRESETS = [
  {
    id: "default",
    label: "Default",
    swatch: "bg-card border-border",
    cardClass:
      "bg-card text-card-foreground border-border dark:bg-[#081224] dark:text-[#f0f9ff] dark:border-sky-400/35 dark:hover:border-sky-400/75 dark:shadow-[0_0_24px_-8px_rgba(56,189,248,0.32)]",
  },
  {
    id: "amber",
    label: "Honey",
    swatch: "bg-amber-200 dark:bg-amber-900/60",
    cardClass:
      "bg-amber-50 text-amber-950 border-amber-200/90 dark:bg-amber-950/55 dark:text-amber-50 dark:border-amber-800/60",
  },
  {
    id: "sage",
    label: "Sage",
    swatch: "bg-emerald-200 dark:bg-emerald-900/60",
    cardClass:
      "bg-emerald-50 text-emerald-950 border-emerald-200/90 dark:bg-emerald-950/55 dark:text-emerald-50 dark:border-emerald-800/60",
  },
  {
    id: "sky",
    label: "Sky",
    swatch: "bg-sky-200 dark:bg-sky-900/60",
    cardClass:
      "bg-sky-50 text-sky-950 border-sky-200/90 dark:bg-sky-950/55 dark:text-sky-50 dark:border-sky-800/60",
  },
  {
    id: "lavender",
    label: "Lavender",
    swatch: "bg-violet-200 dark:bg-violet-900/60",
    cardClass:
      "bg-violet-50 text-violet-950 border-violet-200/90 dark:bg-violet-950/55 dark:text-violet-50 dark:border-violet-800/60",
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "bg-rose-200 dark:bg-rose-900/60",
    cardClass:
      "bg-rose-50 text-rose-950 border-rose-200/90 dark:bg-rose-950/55 dark:text-rose-50 dark:border-rose-800/60",
  },
  {
    id: "terracotta",
    label: "Terracotta",
    swatch: "bg-orange-200 dark:bg-orange-900/60",
    cardClass:
      "bg-orange-50 text-orange-950 border-orange-200/90 dark:bg-orange-950/55 dark:text-orange-50 dark:border-orange-800/60",
  },
  {
    id: "slate",
    label: "Slate",
    swatch: "bg-slate-200 dark:bg-slate-800",
    cardClass:
      "bg-slate-100 text-slate-900 border-slate-200 dark:bg-slate-900/80 dark:text-slate-100 dark:border-slate-700/70",
  },
];

export const BUILTIN_NOTE_BACKGROUNDS = [
  {
    id: "mountain-mist",
    label: "Mountain Mist",
    url: "/note-backgrounds/mountain-mist.svg",
    isDarkArtwork: false,
  },
  {
    id: "botanical",
    label: "Botanical",
    url: "/note-backgrounds/botanical.svg",
    isDarkArtwork: false,
  },
  {
    id: "coastal-waves",
    label: "Coastal Waves",
    url: "/note-backgrounds/coastal-waves.svg",
    isDarkArtwork: false,
  },
  {
    id: "starry-night",
    label: "Starry Night",
    url: "/note-backgrounds/starry-night.svg",
    isDarkArtwork: true,
  },
  {
    id: "warm-terrazzo",
    label: "Terrazzo",
    url: "/note-backgrounds/warm-terrazzo.svg",
    isDarkArtwork: false,
  },
  {
    id: "paper-grid",
    label: "Draft Grid",
    url: "/note-backgrounds/paper-grid.svg",
    isDarkArtwork: false,
  },
];

export function getColorPreset(colorId) {
  return (
    NOTE_COLOR_PRESETS.find((c) => c.id === colorId) || NOTE_COLOR_PRESETS[0]
  );
}
