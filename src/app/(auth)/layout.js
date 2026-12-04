import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function AuthLayout({ children }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/Neon%20SD-Journal%20Emblem.png"
            alt="SD-Journal Emblem"
            className="h-9 w-9 rounded-xl object-cover shadow-sm"
          />
          <span className="text-lg font-semibold tracking-tight">
            SD-Journal
          </span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-4">
        {children}
      </main>
    </div>
  );
}
