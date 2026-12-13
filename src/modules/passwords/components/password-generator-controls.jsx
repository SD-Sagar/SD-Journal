"use client";

import { Check, SlidersHorizontal, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_GENERATOR_CONFIG,
  PASSWORD_LENGTH_OPTIONS,
  generateCustomPassword,
} from "@/modules/passwords/utils/password-generator";
import { cn } from "@/lib/utils/cn";

export function PasswordGeneratorControls({
  config,
  onConfigChange,
  onGenerated,
  hasImage = false,
}) {
  const active = { ...DEFAULT_GENERATOR_CONFIG, ...(config || {}) };

  function updateConfig(patch) {
    const next = { ...active, ...patch };
    onConfigChange(next);
  }

  function toggleRule(key) {
    if (key === "onlyLowercase") {
      const nextVal = !active.onlyLowercase;
      updateConfig(
        nextVal
          ? {
              onlyLowercase: true,
              onlyUppercase: false,
              includeLowercase: true,
              includeUppercase: false,
              includeNumbers: false,
              includeSpecial: false,
            }
          : {
              onlyLowercase: false,
              includeLowercase: true,
            }
      );
      return;
    }

    if (key === "onlyUppercase") {
      const nextVal = !active.onlyUppercase;
      updateConfig(
        nextVal
          ? {
              onlyUppercase: true,
              onlyLowercase: false,
              includeUppercase: true,
              includeLowercase: false,
              includeNumbers: false,
              includeSpecial: false,
            }
          : {
              onlyUppercase: false,
              includeUppercase: true,
            }
      );
      return;
    }

    const nextVal = !active[key];
    const next = {
      ...active,
      onlyLowercase: false,
      onlyUppercase: false,
      [key]: nextVal,
    };

    // Ensure at least one character group stays active
    if (
      !next.includeLowercase &&
      !next.includeUppercase &&
      !next.includeNumbers &&
      !next.includeSpecial
    ) {
      next.includeLowercase = true;
    }

    onConfigChange(next);
  }

  function handleGenerate() {
    const generated = generateCustomPassword(active);
    onGenerated(generated, active);
  }

  const rulesSummary = active.onlyLowercase
    ? "All Small"
    : active.onlyUppercase
    ? "All Big"
    : [
        active.includeLowercase && "a-z",
        active.includeUppercase && "A-Z",
        active.includeNumbers && "0-9",
        active.includeSpecial && "#@!",
      ]
        .filter(Boolean)
        .join(" ");

  return (
    <div className="space-y-2.5 rounded-xl border border-current/15 bg-black/5 p-2.5 sm:p-3 dark:bg-white/5">
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
        {/* Length Dropdown (6, 8, 16, 32, 64) */}
        <Select
          value={String(active.length)}
          onValueChange={(val) => updateConfig({ length: Number(val) })}
        >
          <SelectTrigger className="h-8 w-full sm:w-28 bg-background/85 text-xs text-foreground">
            <SelectValue placeholder="Length" />
          </SelectTrigger>
          <SelectContent>
            {PASSWORD_LENGTH_OPTIONS.map((len) => (
              <SelectItem key={len} value={String(len)}>
                {len} chars
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Character Rules Checklist Dropdown */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant={hasImage ? "secondary" : "outline"}
              className="h-8 w-full sm:w-auto gap-1.5 bg-background/85 px-2.5 text-xs text-foreground justify-between sm:justify-center"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{rulesSummary}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3" align="start">
            <p className="mb-2 text-xs font-semibold text-foreground">
              Character Options
            </p>
            <div className="space-y-1.5 text-xs">
              <RuleToggleRow
                checked={active.includeNumbers}
                disabled={active.onlyLowercase || active.onlyUppercase}
                label="Numbers (0–9)"
                onClick={() => toggleRule("includeNumbers")}
              />
              <RuleToggleRow
                checked={active.includeSpecial}
                disabled={active.onlyLowercase || active.onlyUppercase}
                label="Special Characters (!@#...)"
                onClick={() => toggleRule("includeSpecial")}
              />
              <RuleToggleRow
                checked={active.includeLowercase}
                disabled={active.onlyLowercase || active.onlyUppercase}
                label="Small Letters (a–z)"
                onClick={() => toggleRule("includeLowercase")}
              />
              <RuleToggleRow
                checked={active.includeUppercase}
                disabled={active.onlyLowercase || active.onlyUppercase}
                label="Big Letters (A–Z)"
                onClick={() => toggleRule("includeUppercase")}
              />
              <div className="my-1.5 h-px bg-border" />
              <RuleToggleRow
                checked={active.onlyLowercase}
                label="All Small Letters Only"
                onClick={() => toggleRule("onlyLowercase")}
              />
              <RuleToggleRow
                checked={active.onlyUppercase}
                label="All Big Letters Only"
                onClick={() => toggleRule("onlyUppercase")}
              />
            </div>
          </PopoverContent>
        </Popover>

        {/* Generate Button */}
        <Button
          type="button"
          size="sm"
          onClick={handleGenerate}
          className="col-span-2 h-8 w-full gap-1.5 px-3 text-xs sm:ml-auto sm:w-auto"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Generate
        </Button>
      </div>

      {/* Custom Name / Text Seed & Placement */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Label className="sr-only">Custom text inside password</Label>
          <Input
            value={active.customText || ""}
            onChange={(e) => updateConfig({ customText: e.target.value })}
            placeholder="Optional name/word to include..."
            className="h-8 w-full bg-background/85 text-xs text-foreground"
          />
        </div>
        <Select
          value={active.customPosition || "between"}
          onValueChange={(val) => updateConfig({ customPosition: val })}
        >
          <SelectTrigger className="h-8 w-full shrink-0 sm:w-40 bg-background/85 text-xs text-foreground">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="first">Place: First</SelectItem>
            <SelectItem value="between">Place: Between</SelectItem>
            <SelectItem value="last">Place: Last</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function RuleToggleRow({ checked, disabled = false, label, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition cursor-pointer",
        disabled ? "opacity-45 cursor-not-allowed" : "hover:bg-accent"
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded border transition",
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-background"
        )}
      >
        {checked && <Check className="h-3 w-3" />}
      </span>
    </button>
  );
}
