import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import type { ReactNode } from "react";
import type { EvidenceRef } from "@netpulse/contract";

export type Screen =
  | "dashboard"
  | "journey"
  | "timeline"
  | "monitoring"
  | "apps"
  | "security"
  | "assistant"
  | "learn"
  | "explorer"
  | "recordings"
  | "replay"
  | "export"
  | "plugins"
  | "diagnostics"
  | "sandbox"
  | "fleet"
  | "compare"
  | "settings";

export type NavigationTarget =
  | { screen: "apps"; flowId: number }
  | { screen: "journey"; sessionId: number }
  | { screen: "timeline"; packetId?: number; timestamp?: number }
  | { screen: "diagnostics"; target?: string }
  | { screen: "learn"; lessonId?: string }
  | null;

export type NavigationSource =
  | "dashboard"
  | "journey"
  | "apps"
  | "constellation"
  | "timeline"
  | "compare"
  | "sandbox"
  | "feed"
  | "kpi";

export interface EvidenceNavigationContextValue {
  screen: Screen;
  navigationTarget: NavigationTarget;
  setScreen: (screen: Screen) => void;
  setNavigationTarget: (target: NavigationTarget) => void;
  navigateToEvidence: (ref: EvidenceRef, source?: NavigationSource) => void;
  clearNavigationTarget: () => void;
}

export const EvidenceNavigationContext = createContext<EvidenceNavigationContextValue | null>(null);

const VALID_SCREENS = new Set<Screen>([
  "dashboard",
  "journey",
  "timeline",
  "monitoring",
  "apps",
  "security",
  "assistant",
  "learn",
  "explorer",
  "recordings",
  "replay",
  "export",
  "plugins",
  "diagnostics",
  "sandbox",
  "fleet",
  "compare",
  "settings",
]);

function readScreenFromHash(): Screen {
  if (typeof window === "undefined") return "dashboard";
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0] ?? "";
  return VALID_SCREENS.has(raw as Screen) ? (raw as Screen) : "dashboard";
}

function writeScreenToHash(screen: Screen): void {
  if (typeof window === "undefined") return;
  const target = `#/${screen}`;
  if (window.location.hash !== target) {
    window.history.pushState(null, "", target);
  }
}

export function EvidenceNavigationProvider({ children }: { children: ReactNode }) {
  const [screen, setScreenState] = useState<Screen>(readScreenFromHash);
  const [navigationTarget, setNavigationTargetState] = useState<NavigationTarget>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHashChange = () => {
      setScreenState(readScreenFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onHashChange);
    };
  }, []);

  const setScreen = useCallback((newScreen: Screen) => {
    setScreenState(newScreen);
    writeScreenToHash(newScreen);
  }, []);

  const setNavigationTarget = useCallback((target: NavigationTarget) => {
    setNavigationTargetState(target);
    if (target?.screen) {
      setScreenState(target.screen);
      writeScreenToHash(target.screen);
    }
  }, []);

  const navigateToEvidence = useCallback((ref: EvidenceRef, _source?: NavigationSource) => {
    if (ref.kind === "flow") {
      setNavigationTargetState({ screen: "apps", flowId: ref.id });
      setScreenState("apps");
      writeScreenToHash("apps");
    } else if (ref.kind === "session") {
      setNavigationTargetState({ screen: "journey", sessionId: ref.id });
      setScreenState("journey");
      writeScreenToHash("journey");
    } else if (ref.kind === "packet") {
      setNavigationTargetState({ screen: "timeline", packetId: ref.id });
      setScreenState("timeline");
      writeScreenToHash("timeline");
    }
  }, []);

  const clearNavigationTarget = useCallback(() => {
    setNavigationTargetState(null);
  }, []);

  const value = useMemo(
    () => ({
      screen,
      navigationTarget,
      setScreen,
      setNavigationTarget,
      navigateToEvidence,
      clearNavigationTarget,
    }),
    [screen, navigationTarget, setScreen, setNavigationTarget, navigateToEvidence, clearNavigationTarget]
  );

  return (
    <EvidenceNavigationContext.Provider value={value}>
      {children}
    </EvidenceNavigationContext.Provider>
  );
}

export function useEvidenceNavigation(): EvidenceNavigationContextValue {
  const context = useContext(EvidenceNavigationContext);
  if (!context) {
    throw new Error("useEvidenceNavigation must be used within an EvidenceNavigationProvider");
  }
  return context;
}

export function useOptionalEvidenceNavigation(): EvidenceNavigationContextValue | null {
  return useContext(EvidenceNavigationContext);
}
