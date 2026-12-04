"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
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

export function RegisterForm() {
  const { register, isSubmitting } = useAuthActions();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const res = await register({ name, email, password, confirmPassword });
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
          Create your personal account in seconds — no email verification wait.
        </p>
      </div>

      {/* Registration Form Panel */}
      <Card className="border-0 bg-transparent shadow-none md:col-span-7">
        <CardHeader className="space-y-1.5 px-6 pt-6 sm:px-8 sm:pt-8">
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Create your space
          </CardTitle>
          <CardDescription>
            Start your private journal, sticky notes board, and bookmark vault.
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
              <Label htmlFor="register-name">Full Name</Label>
              <Input
                id="register-name"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="register-email">Email</Label>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="At least 6 chars"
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

              <div className="space-y-2">
                <Label htmlFor="register-confirm">Confirm Password</Label>
                <Input
                  id="register-confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-10"
                  required
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Create Account
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-foreground underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
