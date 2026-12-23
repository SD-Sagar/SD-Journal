"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Globe, Watch } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils/cn";

export const CLOCK_TIMEZONES = [
  { id: "auto", label: "Auto (Local Device)", timeZone: null },
  { id: "Asia/Kolkata", label: "India (IST)", timeZone: "Asia/Kolkata" },
  { id: "Asia/Dhaka", label: "Bangladesh (BST)", timeZone: "Asia/Dhaka" },
  { id: "Asia/Kathmandu", label: "Nepal (NPT)", timeZone: "Asia/Kathmandu" },
  { id: "America/New_York", label: "USA — New York (ET)", timeZone: "America/New_York" },
  { id: "America/Los_Angeles", label: "USA — Los Angeles (PT)", timeZone: "America/Los_Angeles" },
  { id: "Europe/London", label: "UK — London (GMT/BST)", timeZone: "Europe/London" },
  { id: "Asia/Dubai", label: "UAE — Dubai (GST)", timeZone: "Asia/Dubai" },
  { id: "Asia/Singapore", label: "Singapore (SGT)", timeZone: "Asia/Singapore" },
  { id: "Asia/Tokyo", label: "Japan — Tokyo (JST)", timeZone: "Asia/Tokyo" },
  { id: "Australia/Sydney", label: "Australia — Sydney (AEST)", timeZone: "Australia/Sydney" },
  { id: "Pacific/Auckland", label: "New Zealand (NZST)", timeZone: "Pacific/Auckland" },
  { id: "America/Toronto", label: "Canada — Toronto (ET)", timeZone: "America/Toronto" },
  { id: "Europe/Berlin", label: "Germany — Berlin (CET)", timeZone: "Europe/Berlin" },
];

export const CLOCK_STYLES = [
  { id: "system", label: "Minimal System" },
  { id: "roman", label: "Roman Classic" },
  { id: "chronograph", label: "Chronograph" },
  { id: "neon-grid", label: "Neon Grid" },
  { id: "bauhaus", label: "Bauhaus Dot" },
  { id: "antigravity-orbital", label: "Antigravity Orbital" },
  { id: "antigravity-skeleton", label: "Antigravity Skeleton" },
];

function subscribeDesktop(callback) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 1024px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 1024px)").matches;
}

function getZonedTimeParts(date, timeZone) {
  const options = {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  };

  const parts = new Intl.DateTimeFormat("en-GB", options).formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }

  const hours24 = (map.hour ?? date.getHours()) % 24;
  const minutes = map.minute ?? date.getMinutes();
  const seconds = map.second ?? date.getSeconds();

  const formatted12 = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    ...(timeZone ? { timeZone } : {}),
  }).format(date);

  const shortZone = new Intl.DateTimeFormat("en-US", {
    timeZoneName: "short",
    ...(timeZone ? { timeZone } : {}),
  })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;

  return { hours24, minutes, seconds, formatted12, shortZone };
}

/**
 * PC-only Sidebar Analog Clock with second dial, DST-accurate world timezone
 * selector, and 7 per-account dial styles saved in device localStorage.
 * Completely omitted from the DOM on mobile/tablet viewports (< 1024px).
 */
export function DesktopAnalogClock({ userId, className }) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    () => false
  );

  if (!isDesktop) {
    return null;
  }

  return (
    <DesktopAnalogClockBody
      key={userId || "guest"}
      userId={userId || "guest"}
      className={className}
    />
  );
}

function DesktopAnalogClockBody({ userId, className }) {
  const tzKey = `sd-journal-clock-tz:${userId}`;
  const styleKey = `sd-journal-clock-style:${userId}`;

  const [selectedZoneId, setSelectedZoneId] = useState(() => {
    if (typeof window === "undefined") return "auto";
    return (
      window.localStorage.getItem(tzKey) ||
      window.localStorage.getItem("sd-journal-clock-tz") ||
      "auto"
    );
  });

  const [clockStyle, setClockStyle] = useState(() => {
    if (typeof window === "undefined") return "system";
    return window.localStorage.getItem(styleKey) || "system";
  });

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(intervalId);
  }, []);

  function handleZoneChange(val) {
    setSelectedZoneId(val);
    try {
      window.localStorage.setItem(tzKey, val);
    } catch {
      // Ignore storage errors
    }
  }

  function handleStyleChange(val) {
    setClockStyle(val);
    try {
      window.localStorage.setItem(styleKey, val);
    } catch {
      // Ignore storage errors
    }
  }

  const zoneObj =
    CLOCK_TIMEZONES.find((z) => z.id === selectedZoneId) || CLOCK_TIMEZONES[0];

  const timeParts = getZonedTimeParts(new Date(nowMs), zoneObj.timeZone);
  const secDeg = timeParts.seconds * 6;
  const minDeg = timeParts.minutes * 6 + timeParts.seconds * 0.1;
  const hourDeg = ((timeParts.hours24 % 12) + timeParts.minutes / 60) * 30;
  const hour24Deg = (timeParts.hours24 + timeParts.minutes / 60) * 15;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border border-border bg-card/90 p-3.5 shadow-xs backdrop-blur-md",
        "dark:border-sky-400/35 dark:bg-[#081224]/90 dark:shadow-[0_0_24px_-10px_rgba(56,189,248,0.38)]",
        className
      )}
    >
      <AnalogClockFace
        clockStyle={clockStyle}
        hourDeg={hourDeg}
        minDeg={minDeg}
        secDeg={secDeg}
        hour24Deg={hour24Deg}
      />

      <div className="text-center space-y-1">
        <div className="flex items-center justify-center gap-1.5">
          <span className="font-mono text-sm font-semibold tracking-tight tabular-nums text-foreground dark:text-sky-50">
            {timeParts.formatted12}
          </span>
          {timeParts.shortZone && (
            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground dark:bg-sky-400/15 dark:text-sky-300">
              {timeParts.shortZone}
            </span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground truncate max-w-[190px]">
          {zoneObj.id === "auto" ? "Local device clock" : zoneObj.label}
        </p>
      </div>

      <div className="w-full space-y-1.5 pt-0.5">
        <Select value={selectedZoneId} onValueChange={handleZoneChange}>
          <SelectTrigger
            className="h-8 w-full bg-background/75 text-xs dark:border-sky-400/35"
            title="Select clock timezone"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground dark:text-sky-300" />
            <SelectValue placeholder="Choose region" />
          </SelectTrigger>
          <SelectContent>
            {CLOCK_TIMEZONES.map((tz) => (
              <SelectItem key={tz.id} value={tz.id}>
                {tz.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={clockStyle} onValueChange={handleStyleChange}>
          <SelectTrigger
            className="h-8 w-full bg-background/75 text-xs dark:border-sky-400/35"
            title="Choose clock dial style"
          >
            <Watch className="h-3.5 w-3.5 shrink-0 text-muted-foreground dark:text-sky-300" />
            <SelectValue placeholder="Clock style" />
          </SelectTrigger>
          <SelectContent>
            {CLOCK_STYLES.map((st) => (
              <SelectItem key={st.id} value={st.id}>
                {st.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function pointOnCircle(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: 50 + r * Math.sin(rad),
    y: 50 - r * Math.cos(rad),
  };
}

function AnalogClockFace({ clockStyle, hourDeg, minDeg, secDeg, hour24Deg }) {
  const isOrbital = clockStyle === "antigravity-orbital";
  const isSkeleton = clockStyle === "antigravity-skeleton";
  const isNeon = clockStyle === "neon-grid";
  const isChrono = clockStyle === "chronograph";

  const orbitalHour = pointOnCircle(18, hourDeg);
  const orbitalMin = pointOnCircle(29, minDeg);
  const orbitalSec = pointOnCircle(40, secDeg);

  return (
    <div
      className={cn(
        "relative flex h-32 w-32 shrink-0 items-center justify-center border border-border bg-[var(--paper-bg)] shadow-inner dark:border-sky-400/50 dark:bg-[#040a18] dark:shadow-[inset_0_0_22px_rgba(56,189,248,0.22)]",
        isNeon ? "rounded-2xl" : "rounded-full"
      )}
    >
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full"
        aria-label="Analog clock"
      >
        <defs>
          <filter id="sdNeonGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ================================================================
            1. NEON GRID — Cyber HUD Reticle, Corner Brackets & Glowing Arcs
            ================================================================ */}
        {isNeon && (
          <g>
            {/* Outer tech frame & corner HUD brackets */}
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="18"
              fill="none"
              className="stroke-amber-600/35 dark:stroke-sky-400/40"
              strokeWidth="1"
            />
            <path
              d="M12 22 V12 H22 M78 12 H88 V22 M88 78 V88 H78 M22 88 H12 V78"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              filter="url(#sdNeonGlow)"
              className="stroke-amber-600 dark:stroke-sky-400"
            />
            {/* Grid crosshairs & concentric radar rings */}
            <line
              x1="50"
              y1="9"
              x2="50"
              y2="91"
              strokeWidth="0.6"
              strokeDasharray="2 3"
              className="stroke-amber-700/25 dark:stroke-sky-400/25"
            />
            <line
              x1="9"
              y1="50"
              x2="91"
              y2="50"
              strokeWidth="0.6"
              strokeDasharray="2 3"
              className="stroke-amber-700/25 dark:stroke-sky-400/25"
            />
            <circle
              cx="50"
              cy="50"
              r="34"
              fill="none"
              strokeDasharray="16 6 4 6"
              strokeWidth="1.2"
              filter="url(#sdNeonGlow)"
              className="stroke-amber-600/60 dark:stroke-sky-400/70"
            />
            <circle
              cx="50"
              cy="50"
              r="20"
              fill="none"
              strokeDasharray="4 4"
              strokeWidth="0.8"
              className="stroke-amber-700/40 dark:stroke-sky-300/40"
            />
            {/* 12 neon tick bars */}
            {Array.from({ length: 12 }).map((_, i) => {
              const p1 = pointOnCircle(37, i * 30);
              const p2 = pointOnCircle(42, i * 30);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth={i % 3 === 0 ? 2.4 : 1.3}
                  strokeLinecap="round"
                  filter="url(#sdNeonGlow)"
                  className={
                    i % 3 === 0
                      ? "stroke-amber-600 dark:stroke-sky-300"
                      : "stroke-foreground/60 dark:stroke-sky-400/70"
                  }
                />
              );
            })}
          </g>
        )}

        {/* ================================================================
            2. CHRONOGRAPH — Tachymeter Bezel, Pushers & 3 Racing Subdials
            ================================================================ */}
        {isChrono && (
          <g>
            {/* Subtle crown & chrono pushers on right edge */}
            <rect
              x="92.5"
              y="46.5"
              width="4"
              height="7"
              rx="1"
              className="fill-muted-foreground/60 dark:fill-sky-300/60"
            />
            <line
              x1="85"
              y1="30"
              x2="88.5"
              y2="27.5"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="stroke-amber-600/80 dark:stroke-sky-400/80"
            />
            <line
              x1="85"
              y1="70"
              x2="88.5"
              y2="72.5"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="stroke-muted-foreground/70 dark:stroke-sky-300/70"
            />

            {/* Dual tachymeter bezel rings */}
            <circle
              cx="50"
              cy="50"
              r="47"
              fill="none"
              strokeWidth="2.2"
              className="stroke-foreground/80 dark:stroke-sky-400/60"
            />
            <circle
              cx="50"
              cy="50"
              r="39"
              fill="none"
              strokeWidth="0.8"
              className="stroke-border dark:stroke-sky-400/35"
            />

            {/* Tachymeter ticks & 60/15/30/45 markers */}
            {Array.from({ length: 60 }).map((_, i) => {
              const p1 = pointOnCircle(i % 5 === 0 ? 40 : 42.5, i * 6);
              const p2 = pointOnCircle(45.5, i * 6);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth={i % 5 === 0 ? 1.5 : 0.6}
                  className={
                    i === 0
                      ? "stroke-amber-600 dark:stroke-sky-300"
                      : "stroke-foreground/75 dark:stroke-sky-200/75"
                  }
                />
              );
            })}

            {/* Left Subdial (24-Hour Indicator) */}
            <circle
              cx="31"
              cy="50"
              r="10.5"
              fill="none"
              strokeWidth="0.9"
              className="stroke-muted-foreground/55 dark:stroke-sky-400/50"
            />
            <line
              x1="31"
              y1="50"
              x2={31 + 7 * Math.sin((hour24Deg * Math.PI) / 180)}
              y2={50 - 7 * Math.cos((hour24Deg * Math.PI) / 180)}
              strokeWidth="1.2"
              strokeLinecap="round"
              className="stroke-amber-600 dark:stroke-sky-300"
            />

            {/* Right Subdial (Minute Counter) */}
            <circle
              cx="69"
              cy="50"
              r="10.5"
              fill="none"
              strokeWidth="0.9"
              className="stroke-muted-foreground/55 dark:stroke-sky-400/50"
            />
            <line
              x1="69"
              y1="50"
              x2={69 + 7 * Math.sin((minDeg * Math.PI) / 180)}
              y2={50 - 7 * Math.cos((minDeg * Math.PI) / 180)}
              strokeWidth="1.2"
              strokeLinecap="round"
              className="stroke-foreground dark:stroke-white"
            />

            {/* Bottom Subdial (Active 60s Sweep) */}
            <circle
              cx="50"
              cy="70"
              r="10.5"
              fill="none"
              strokeWidth="0.9"
              className="stroke-muted-foreground/55 dark:stroke-sky-400/50"
            />
            <line
              x1="50"
              y1="70"
              x2={50 + 7.5 * Math.sin((secDeg * Math.PI) / 180)}
              y2={70 - 7.5 * Math.cos((secDeg * Math.PI) / 180)}
              strokeWidth="1.2"
              strokeLinecap="round"
              className="stroke-amber-600 dark:stroke-sky-400"
            />
          </g>
        )}

        {/* ================================================================
            3. ANTIGRAVITY ORBITAL — Zero-Gravity Planetary Rings & Moons
            ================================================================ */}
        {isOrbital && (
          <g>
            {/* Central Eclipse Core */}
            <circle
              cx="50"
              cy="50"
              r="7.5"
              filter="url(#sdNeonGlow)"
              className="fill-foreground/90 dark:fill-sky-400/90"
            />
            <circle
              cx="50"
              cy="50"
              r="4.5"
              className="fill-[var(--paper-bg)] dark:fill-[#040a18]"
            />

            {/* 3 Concentric Orbital Tracks */}
            <circle
              cx="50"
              cy="50"
              r="18"
              fill="none"
              strokeDasharray="3 2"
              strokeWidth="0.9"
              className="stroke-foreground/45 dark:stroke-sky-300/45"
            />
            <circle
              cx="50"
              cy="50"
              r="29"
              fill="none"
              strokeWidth="1"
              className="stroke-foreground/35 dark:stroke-sky-400/40"
            />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              strokeDasharray="1.5 3"
              strokeWidth="1"
              className="stroke-amber-600/50 dark:stroke-sky-400/55"
            />

            {/* Faint tether rays */}
            <line
              x1="50"
              y1="50"
              x2={orbitalHour.x}
              y2={orbitalHour.y}
              strokeWidth="1.2"
              className="stroke-foreground/35 dark:stroke-white/35"
            />
            <line
              x1="50"
              y1="50"
              x2={orbitalMin.x}
              y2={orbitalMin.y}
              strokeWidth="1"
              className="stroke-foreground/25 dark:stroke-sky-200/35"
            />

            {/* Orbiting Hour Planet */}
            <circle
              cx={orbitalHour.x}
              cy={orbitalHour.y}
              r="4.6"
              filter="url(#sdNeonGlow)"
              className="fill-foreground dark:fill-white"
            />
            {/* Orbiting Minute Planet */}
            <circle
              cx={orbitalMin.x}
              cy={orbitalMin.y}
              r="3.4"
              filter="url(#sdNeonGlow)"
              className="fill-foreground/85 dark:fill-sky-200"
            />
            {/* Orbiting Second Satellite */}
            <circle
              cx={orbitalSec.x}
              cy={orbitalSec.y}
              r="2.4"
              filter="url(#sdNeonGlow)"
              className="fill-amber-600 dark:fill-sky-400"
            />
          </g>
        )}

        {/* ================================================================
            4. ANTIGRAVITY SKELETON — Exposed Rotating Clockwork Tourbillon
            ================================================================ */}
        {isSkeleton && (
          <g>
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              strokeWidth="1.6"
              className="stroke-foreground/75 dark:stroke-sky-400/55"
            />

            {/* Rotating escapement wheel (tied to seconds) */}
            <g transform={`rotate(${secDeg * 2} 37 40)`}>
              <circle
                cx="37"
                cy="40"
                r="14"
                fill="none"
                strokeWidth="1.4"
                strokeDasharray="3 2"
                className="stroke-muted-foreground/55 dark:stroke-sky-400/45"
              />
              <line
                x1="25"
                y1="40"
                x2="49"
                y2="40"
                strokeWidth="1"
                className="stroke-muted-foreground/45 dark:stroke-sky-400/35"
              />
              <line
                x1="37"
                y1="28"
                x2="37"
                y2="52"
                strokeWidth="1"
                className="stroke-muted-foreground/45 dark:stroke-sky-400/35"
              />
            </g>

            {/* Secondary gear wheel (tied to minutes) */}
            <g transform={`rotate(${-minDeg * 2} 63 60)`}>
              <circle
                cx="63"
                cy="60"
                r="13"
                fill="none"
                strokeWidth="1.4"
                strokeDasharray="2.5 2"
                className="stroke-amber-600/45 dark:stroke-sky-300/45"
              />
              <circle
                cx="63"
                cy="60"
                r="5"
                fill="none"
                strokeWidth="1"
                className="stroke-amber-600/55 dark:stroke-sky-300/55"
              />
            </g>

            {/* Exposed skeleton bridge */}
            <path
              d="M15 50 H35 A15 15 0 0 1 65 50 H85"
              fill="none"
              strokeWidth="1.2"
              className="stroke-foreground/40 dark:stroke-sky-200/40"
            />

            {/* Hour markers */}
            {Array.from({ length: 12 }).map((_, i) => {
              const p1 = pointOnCircle(40, i * 30);
              const p2 = pointOnCircle(44.5, i * 30);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth={i % 3 === 0 ? 2 : 1}
                  className="stroke-foreground/80 dark:stroke-sky-200/80"
                />
              );
            })}
          </g>
        )}

        {/* ================================================================
            5. CLASSIC DIALS (Minimal System, Roman Classic, Bauhaus Dot)
            ================================================================ */}
        {!isNeon && !isChrono && !isOrbital && !isSkeleton && (
          <g>
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              className="stroke-border dark:stroke-sky-400/30"
              strokeWidth="1.2"
            />

            {clockStyle === "bauhaus"
              ? Array.from({ length: 12 }).map((_, i) => {
                  const p = pointOnCircle(39, i * 30);
                  const isQuarter = i % 3 === 0;
                  return (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={isQuarter ? 2.6 : 1.4}
                      className={
                        isQuarter
                          ? "fill-foreground dark:fill-sky-300"
                          : "fill-muted-foreground/60 dark:fill-sky-400/45"
                      }
                    />
                  );
                })
              : Array.from({ length: 60 }).map((_, i) => {
                  const isHour = i % 5 === 0;
                  const p1 = pointOnCircle(isHour ? 37 : 40.5, i * 6);
                  const p2 = pointOnCircle(43, i * 6);
                  return (
                    <line
                      key={i}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      strokeWidth={isHour ? 1.8 : 0.7}
                      strokeLinecap="round"
                      className={
                        isHour
                          ? "stroke-foreground dark:stroke-sky-200"
                          : "stroke-muted-foreground/45 dark:stroke-sky-400/35"
                      }
                    />
                  );
                })}

            {clockStyle === "roman" && (
              <g className="fill-foreground dark:fill-sky-100 font-serif text-[8.5px] font-semibold">
                <text x="50" y="21" textAnchor="middle">XII</text>
                <text x="82" y="53" textAnchor="middle">III</text>
                <text x="50" y="85" textAnchor="middle">VI</text>
                <text x="18" y="53" textAnchor="middle">IX</text>
              </g>
            )}
          </g>
        )}

        {/* ================================================================
            HANDS (for all non-orbital styles)
            ================================================================ */}
        {!isOrbital && (
          <g filter={isNeon ? "url(#sdNeonGlow)" : undefined}>
            {/* Hour hand */}
            <line
              x1="50"
              y1="54"
              x2="50"
              y2={clockStyle === "bauhaus" ? "30" : "27"}
              strokeWidth={clockStyle === "bauhaus" ? "4.2" : isSkeleton ? "2.8" : "3.2"}
              strokeLinecap={clockStyle === "bauhaus" ? "butt" : "round"}
              transform={`rotate(${hourDeg} 50 50)`}
              className="stroke-foreground dark:stroke-white"
            />

            {/* Minute hand */}
            <line
              x1="50"
              y1="55"
              x2="50"
              y2="17"
              strokeWidth={clockStyle === "bauhaus" ? "2.6" : "2.1"}
              strokeLinecap={clockStyle === "bauhaus" ? "butt" : "round"}
              transform={`rotate(${minDeg} 50 50)`}
              className="stroke-foreground/90 dark:stroke-sky-100"
            />

            {/* Second hand */}
            <g transform={`rotate(${secDeg} 50 50)`}>
              <line
                x1="50"
                y1={isChrono ? "65" : "60"}
                x2="50"
                y2="12"
                strokeWidth="1.25"
                strokeLinecap="round"
                className="stroke-amber-600 dark:stroke-sky-400"
              />
              {isChrono && (
                <circle
                  cx="50"
                  cy="62"
                  r="2.2"
                  className="fill-amber-600 dark:fill-sky-400"
                />
              )}
              <circle
                cx="50"
                cy="50"
                r="3"
                className="fill-amber-600 dark:fill-sky-400"
              />
            </g>

            <circle
              cx="50"
              cy="50"
              r="1.4"
              className="fill-background dark:fill-[#040a18]"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
