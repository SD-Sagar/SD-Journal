"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  BookOpen,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Paintbrush,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { DesktopAnalogClock } from "@/modules/journal/components/desktop-analog-clock";
import { useAuthActions } from "@/modules/auth/hooks/use-auth";
import { syncCacheOwner } from "@/lib/cache/client-cache";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Overview",
    shortLabel: "Home",
    icon: LayoutDashboard,
  },
  {
    href: "/journal",
    label: "Personal Journal",
    shortLabel: "Journal",
    icon: BookOpen,
  },
  {
    href: "/sticky-notes",
    label: "Sticky Notes",
    shortLabel: "Notes",
    icon: StickyNote,
  },
  {
    href: "/bookmarks",
    label: "Bookmark Saver",
    shortLabel: "Links",
    icon: Bookmark,
  },
  {
    href: "/passwords",
    label: "Password Archive",
    shortLabel: "Vault",
    icon: KeyRound,
  },
  {
    href: "/drawings",
    label: "Drawing Archive",
    shortLabel: "Draw",
    icon: Paintbrush,
  },
  {
    href: "/recycle-bin",
    label: "Recycle Bin",
    shortLabel: "Trash",
    icon: Trash2,
  },
];

const MOBILE_BAR_HREFS = [
  "/dashboard",
  "/journal",
  "/sticky-notes",
  "/drawings",
];

export function AppShell({ user, profile, children }) {
  const pathname = usePathname();
  const { logout, isSubmitting } = useAuthActions();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    syncCacheOwner(user?.id);
  }, [user?.id]);

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Journaler";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar (Fixed so emblem, nav, clock & user footer never scroll) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card/60">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/dashboard" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/Neon%20SD-Journal%20Emblem.png"
              alt="SD-Journal Emblem"
              className="h-10 w-10 rounded-xl border border-border/80 bg-black object-cover shadow-xs dark:border-sky-400/40"
            />
            <span className="text-base font-semibold tracking-tight">
              SD-Journal
            </span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* PC-Only Analog Clock below all sidebar navigation items (hidden on Recycle Bin) */}
          {!pathname.startsWith("/recycle-bin") && (
            <DesktopAnalogClock userId={user?.id} />
          )}
        </div>

        <div className="shrink-0 border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-foreground">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.email}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={logout}
              disabled={isSubmitting}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/Neon%20SD-Journal%20Emblem.png"
              alt="SD-Journal Emblem"
              className="h-9 w-9 rounded-xl border border-border/70 bg-black/5 object-cover dark:border-sky-400/40 dark:bg-[#040812]"
            />
            <span className="font-semibold tracking-tight">SD-Journal</span>
          </Link>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileDrawerOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </Button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileDrawerOpen && (
          <div className="border-b border-border bg-card px-4 py-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between rounded-xl bg-muted/60 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {user?.email}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={logout}
                disabled={isSubmitting}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
            <nav className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/40 text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.shortLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 px-0.5 py-1.5 backdrop-blur-md lg:hidden">
          {NAV_ITEMS.filter((item) => MOBILE_BAR_HREFS.includes(item.href)).map(
            (item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] sm:text-[11px] font-medium transition-colors",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-9 items-center justify-center rounded-full transition-colors",
                      active && "bg-primary text-primary-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="truncate">{item.shortLabel}</span>
                </Link>
              );
            }
          )}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] sm:text-[11px] font-medium transition-colors",
              mobileDrawerOpen ||
                !MOBILE_BAR_HREFS.some(
                  (h) => pathname === h || pathname.startsWith(`${h}/`)
                )
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-label="More navigation links"
          >
            <span
              className={cn(
                "flex h-7 w-9 items-center justify-center rounded-full transition-colors",
                mobileDrawerOpen && "bg-primary text-primary-foreground"
              )}
            >
              <Menu className="h-4 w-4" />
            </span>
            <span className="truncate">More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
