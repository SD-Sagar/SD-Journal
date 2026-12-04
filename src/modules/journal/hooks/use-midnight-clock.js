"use client";

import { useEffect, useRef, useState } from "react";
import { getTodayDateString } from "@/lib/utils/date";

/**
 * Tracks local calendar date (`YYYY-MM-DD`) and fires `onMidnightRollover`
 * accurately at local 12:00 AM (and on tab wake/focus if sleep spanned midnight).
 */
export function useMidnightClock(onMidnightRollover) {
  const [todayDate, setTodayDate] = useState(() => getTodayDateString());
  const todayRef = useRef(todayDate);
  const callbackRef = useRef(onMidnightRollover);

  useEffect(() => {
    callbackRef.current = onMidnightRollover;
  }, [onMidnightRollover]);

  useEffect(() => {
    todayRef.current = todayDate;
  }, [todayDate]);

  useEffect(() => {
    let timerId = null;

    function checkAndSchedule() {
      const currentLocal = getTodayDateString();
      if (currentLocal !== todayRef.current) {
        const previous = todayRef.current;
        todayRef.current = currentLocal;
        setTodayDate(currentLocal);
        callbackRef.current?.(previous, currentLocal);
      }

      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        250
      );
      const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());

      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(checkAndSchedule, msUntilMidnight);
    }

    checkAndSchedule();

    function handleWake() {
      if (document.visibilityState === "visible") {
        checkAndSchedule();
      }
    }

    document.addEventListener("visibilitychange", handleWake);
    window.addEventListener("focus", checkAndSchedule);

    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleWake);
      window.removeEventListener("focus", checkAndSchedule);
    };
  }, []);

  return todayDate;
}
