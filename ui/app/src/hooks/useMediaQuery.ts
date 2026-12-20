import { useEffect, useState } from "react";

function fallbackMatchWidth(query: string): boolean {
  if (typeof window === "undefined") return false;
  const maxMatch = query.match(/\(\s*max-width\s*:\s*(\d+)px\s*\)/i);
  if (maxMatch && maxMatch[1]) {
    return window.innerWidth <= Number.parseInt(maxMatch[1], 10);
  }
  const minMatch = query.match(/\(\s*min-width\s*:\s*(\d+)px\s*\)/i);
  if (minMatch && minMatch[1]) {
    return window.innerWidth >= Number.parseInt(minMatch[1], 10);
  }
  return false;
}

/** Reactive CSS media query hook — stays synchronized on window resize/orientation change. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    if (typeof window.matchMedia !== "function") {
      return fallbackMatchWidth(query);
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (typeof window.matchMedia !== "function") {
      const onResize = () => setMatches(fallbackMatchWidth(query));
      onResize();
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }
    const mq = window.matchMedia(query);
    setMatches(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [query]);

  return matches;
}
