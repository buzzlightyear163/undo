import { useEffect, useRef, useState } from "react";
import { getJSON } from "./api";

// Polls a JSON endpoint. Keeps the last good value while a refresh is in flight.
export function usePoll<T>(url: string | null, everyMs = 15_000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const urlRef = useRef(url);
  urlRef.current = url;
  useEffect(() => {
    if (!url) return;
    let alive = true;
    setLoading(true);
    const load = () =>
      getJSON<T>(url)
        .then((d) => {
          if (!alive || urlRef.current !== url) return;
          setData(d);
          setError(null);
        })
        .catch((e) => alive && setError(String(e?.message || e)))
        .finally(() => alive && setLoading(false));
    load();
    const t = everyMs > 0 ? setInterval(load, everyMs) : null;
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, [url, everyMs]);
  return { data, error, loading };
}

export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(text);
    window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 1400);
  };
  return { copied, copy };
}
