"use client";

import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  formatDateToISO,
  getTodayDateString,
  parseISODateLocal,
} from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DiaryCalendarPopover({
  selectedDate,
  entryDates = [],
  onSelectDate,
}) {
  const [open, setOpen] = useState(false);
  const initial = parseISODateLocal(selectedDate);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  const datesWithEntries = useMemo(
    () => new Set(entryDates.map((d) => d.entry_date)),
    [entryDates]
  );

  const todayStr = getTodayDateString();

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = formatDateToISO(new Date(viewYear, viewMonth, day));
      cells.push({ day, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" }
  );

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          const parsed = parseISODateLocal(selectedDate);
          setViewYear(parsed.getFullYear());
          setViewMonth(parsed.getMonth());
        }
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <CalendarIcon className="h-4 w-4" />
          <span>Calendar</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="center">
        <div className="mb-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={prevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-semibold">{monthLabel}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={nextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} />;
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayStr;
            const hasEntry = datesWithEntries.has(cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  onSelectDate(cell.iso);
                  setOpen(false);
                }}
                className={cn(
                  "relative flex h-8 w-8 flex-col items-center justify-center rounded-lg text-xs transition cursor-pointer",
                  isSelected
                    ? "bg-primary text-primary-foreground font-semibold"
                    : isToday
                    ? "border border-ring font-semibold text-foreground hover:bg-accent"
                    : "hover:bg-accent text-foreground"
                )}
              >
                <span>{cell.day}</span>
                {hasEntry && (
                  <span
                    className={cn(
                      "absolute bottom-0.5 h-1 w-1 rounded-full",
                      isSelected
                        ? "bg-amber-300 dark:bg-slate-950"
                        : "bg-amber-500 dark:bg-sky-400"
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-sky-400" />
            Has entry
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              onSelectDate(todayStr);
              setOpen(false);
            }}
          >
            Jump to Today
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
