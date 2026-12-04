import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Camera,
  StickyNote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/Neon%20SD-Journal%20Emblem.png"
            alt="SD-Journal Emblem"
            className="h-11 w-11 rounded-xl border border-border/80 bg-black/5 object-cover shadow-sm dark:border-sky-400/45 dark:bg-[#040812]"
          />
          <span className="text-xl font-semibold tracking-tight">
            SD-Journal
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild>
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Get Started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12">
        <div className="max-w-2xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            Personal Productivity Sanctuary
          </span>
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Your daily journal, quick notes, and saved web—crafted in one calm
            space.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            SD-Journal brings together colorful sticky notes, a book-inspired
            personal diary with sentence-level photo memories, and an organized
            bookmark library—backed up cleanly whenever you need.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" asChild>
              <Link href="/register">
                Open Your Journal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <StickyNote className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold">Sticky Notes</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Capture fleeting thoughts with custom color palettes, scenic
              backdrops, or your own uploaded backgrounds.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <Camera className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold">Personal Journal</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Write on warm, paginated diary pages and attach multiple photos
              directly to individual sentences.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Bookmark className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold">Bookmark Saver</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Save links with automatic metadata previews, folders, tags, and
              smart duplicate detection.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
