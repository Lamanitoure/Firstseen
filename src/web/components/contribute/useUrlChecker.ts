import { useCallback, useEffect, useRef, useState } from "react";
import type { UrlCheckResult } from "../../../submissions/types";

export type UrlCheckEntry =
  | { state: "checking" }
  | { state: "done"; result: UrlCheckResult }
  | { state: "error" };

function looksLikeHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://")) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && parsed.hostname.includes("."));
  } catch {
    return false;
  }
}

export interface UseUrlCheckerOptions {
  onResult?: (url: string, result: UrlCheckResult) => void;
}

export function useUrlChecker(options?: UseUrlCheckerOptions) {
  const [entries, setEntries] = useState<Record<string, UrlCheckEntry>>({});
  const timersRef = useRef<Map<string, number>>(new Map());
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const onResultRef = useRef(options?.onResult);
  onResultRef.current = options?.onResult;

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers.values()) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  const checkNow = useCallback(async (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!looksLikeHttpsUrl(url)) return;

    const existing = entriesRef.current[url];
    if (existing && (existing.state === "checking" || existing.state === "done")) {
      return;
    }

    setEntries((prev) => ({ ...prev, [url]: { state: "checking" } }));
    try {
      const res = await fetch("/api/check-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        setEntries((prev) => ({ ...prev, [url]: { state: "error" } }));
        return;
      }
      const data = (await res.json()) as UrlCheckResult;
      setEntries((prev) => ({ ...prev, [url]: { state: "done", result: data } }));
      onResultRef.current?.(url, data);
    } catch {
      setEntries((prev) => ({ ...prev, [url]: { state: "error" } }));
    }
  }, []);

  const scheduleCheck = useCallback(
    (rawUrl: string) => {
      const url = rawUrl.trim();
      if (!looksLikeHttpsUrl(url)) return;
      const existing = entriesRef.current[url];
      if (existing?.state === "done") return;

      const prevTimer = timersRef.current.get(url);
      if (prevTimer) window.clearTimeout(prevTimer);

      const timer = window.setTimeout(() => {
        timersRef.current.delete(url);
        void checkNow(url);
      }, 650);
      timersRef.current.set(url, timer);
    },
    [checkNow]
  );

  const getEntry = useCallback(
    (rawUrl: string): UrlCheckEntry | null => {
      const url = rawUrl.trim();
      if (!url) return null;
      return entries[url] ?? null;
    },
    [entries]
  );

  const collectDoneResults = useCallback(
    (urls: string[]): UrlCheckResult[] => {
      const out: UrlCheckResult[] = [];
      for (const raw of urls) {
        const entry = entries[raw.trim()];
        if (entry?.state === "done") {
          out.push(entry.result);
        }
      }
      return out;
    },
    [entries]
  );

  return { scheduleCheck, checkNow, getEntry, collectDoneResults };
}
