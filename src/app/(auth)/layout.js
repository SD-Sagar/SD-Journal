import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function AuthLayout({ children }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      {/* Ambient backdrop — subtle warm paper glow in light mode, Solo Leveling cyan aura in dark mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(139,111,78,0.12),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(217,180,140,0.12),transparent_50%)] dark:bg-[radial-gradient(circle_at_top_center,rgba(56,189,248,0.16),transparent_48%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.14),transparent_50%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden dark:block opacity-20 [background-image:linear-gradient(to_right,rgba(56,189,248,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(56,189,248,0.14)_1px,transparent_1px)] [background-size:48px_48px]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
        <Link href="/" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/Neon%20SD-Journal%20Emblem.png"
            alt="SD-Journal Emblem"
            className="h-11 w-11 rounded-xl border border-border/80 bg-black/5 object-cover shadow-sm dark:border-sky-400/50 dark:bg-[#040812] dark:shadow-[0_0_18px_rgba(56,189,248,0.35)]"
          />
          <div>
            <span className="block text-lg font-semibold leading-none tracking-tight">
              SD-Journal
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              Notes · Diary · Bookmarks
            </span>
          </div>
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6">
        {children}
      </main>
    </div>
  );
}
