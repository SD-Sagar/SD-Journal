"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  StickyNote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuthActions } from "@/modules/auth/hooks/use-auth";

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");
  const safeRedirect =
    redirectParam && redirectParam.startsWith("/") ? redirectParam : "/dashboard";

  const { login, isSubmitting } = useAuthActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const res = await login({ email, password, rememberMe }, safeRedirect);
    if (!res.ok) {
      setError(res.error);
    }
  }

  return (
    <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card/90 shadow-lg backdrop-blur-md md:grid-cols-12">
      {/* Brand / Emblem Showcase Panel */}
      <div className="relative flex flex-col items-center justify-center border-b border-border bg-muted/45 px-6 py-7 text-center md:col-span-5 md:border-b-0 md:border-r md:px-7 md:py-10">
        <div className="relative mb-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 rounded-3xl bg-amber-500/15 blur-xl dark:bg-sky-400/25"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/Neon%20SD-Journal%20Emblem.png"
            alt="SD-Journal Emblem"
            className="relative h-24 w-24 rounded-2xl border border-border/80 bg-[#040812] object-cover shadow-md sm:h-28 sm:w-28 md:h-32 md:w-32 dark:border-sky-400/60 dark:shadow-[0_0_28px_rgba(56,189,248,0.38)]"
          />
        </div>

        <h2 className="font-serif text-xl font-semibold tracking-tight sm:text-2xl">
          SD-Journal
        </h2>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Your private space for sticky notes, 30-line daily memories, and
          curated web bookmarks.
        </p>

        <div className="mt-5 hidden flex-wrap justify-center gap-2 md:flex">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <StickyNote className="h-3 w-3" /> Notes
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <BookOpen className="h-3 w-3" /> Diary
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <Bookmark className="h-3 w-3" /> Bookmarks
          </span>
        </div>
      </div>

      {/* Sign In Form Panel */}
      <Card className="border-0 bg-transparent shadow-none md:col-span-7">
        <CardHeader className="space-y-1.5 px-6 pt-6 sm:px-8 sm:pt-8">
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Welcome back
          </CardTitle>
          <CardDescription>
            Sign in to open your workspace and continue where you left off.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-7 sm:px-8 sm:pb-8">
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Keep me signed in on this device
            </label>

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Sign In
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to SD-Journal?{" "}
            <Link
              href="/register"
              className="font-semibold text-foreground underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
