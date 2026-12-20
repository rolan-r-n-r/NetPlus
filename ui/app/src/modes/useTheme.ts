// ThemeProvider & hook — light, dark, or follow-system preference.
// Persists under localStorage["netpulse.theme"] with guarded storage access so
// private/sandboxed environments never throw. Keeps ThemeToggle and Settings
// synchronized through a single React Context while preserving useTheme()'s
// [theme, toggle] return tuple for backward compatibility.

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";
export type ThemePreference = "light" | "dark" | "system";
const STORAGE_KEY = "netpulse.theme";

function readSavedPreference(): ThemePreference {
  try {
    if (typeof localStorage === "undefined") return "light";
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
  } catch {
    /* Storage unavailable — default to light */
  }
  return "light";
}

function getSystemTheme(): Theme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(pref: ThemePreference): Theme {
  return pref === "system" ? getSystemTheme() : pref;
}

function applyThemeToDocument(resolved: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") root.setAttribute("data-theme", "dark");
  else root.removeAttribute("data-theme");
}

interface ThemeContextValue {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readSavedPreference);
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? "dark" : "light");
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const theme: Theme = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, pref);
      }
    } catch {
      /* Storage unavailable — keep in-memory choice */
    }
  }, []);

  const toggle = useCallback(() => {
    setPreference(resolveTheme(preference) === "dark" ? "light" : "dark");
  }, [preference, setPreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, preference, setPreference, toggle }),
    [theme, preference, setPreference, toggle]
  );

  return createElement(ThemeContext.Provider, { value }, children);
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  // Graceful standalone fallback for isolated unit tests without ThemeProvider.
  const resolved = resolveTheme(readSavedPreference());
  return {
    theme: resolved,
    preference: resolved,
    setPreference: () => {},
    toggle: () => {},
  };
}

/** Apply and persist the theme; returns [theme, toggle]. */
export function useTheme(): [Theme, () => void] {
  const ctx = useContext(ThemeContext);
  const [localTheme, setLocalTheme] = useState<Theme>(() => resolveTheme(readSavedPreference()));

  useEffect(() => {
    if (ctx) return;
    applyThemeToDocument(localTheme);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, localTheme);
      }
    } catch {
      /* ignore */
    }
  }, [ctx, localTheme]);

  const localToggle = useCallback(() => {
    setLocalTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  return ctx ? [ctx.theme, ctx.toggle] : [localTheme, localToggle];
}
