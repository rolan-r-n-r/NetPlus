import { useState, useCallback, useRef, useEffect } from "react";
import type { SessionDiff, SessionSummary } from "@netpulse/contract";
import { query } from "../ipc";

export function parseSessionId(input: string): number {
  const parsed = Number.parseInt(input.trim(), 10);
  return Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
}

export interface SemanticExplanationResult {
  rttDeltaMs: number;
  ttfbDeltaMs: number;
  protocolShift: string;
  semanticExplanation: string;
}

/** Compute true directional diff and semantic explanation from baseline -> target */
export function computeDirectionalDiff(
  baselineId: number,
  targetId: number,
  rawRttDelta: number,
  rawTtfbDelta: number,
  rawProtocolShift: string
): SemanticExplanationResult {
  // If baselineId > targetId (e.g. Session 2 vs Session 1), reverse delta signs and protocol direction
  const isSwapped = baselineId > targetId;

  const rttDeltaMs = Math.round((isSwapped ? -rawRttDelta : rawRttDelta) * 10) / 10;
  const ttfbDeltaMs = Math.round((isSwapped ? -rawTtfbDelta : rawTtfbDelta) * 10) / 10;

  // Reverse protocol shift direction when swapped
  let protocolShift = rawProtocolShift || "Unchanged";
  if (isSwapped) {
    if (protocolShift.includes("→")) {
      const parts = protocolShift.split("→").map((p) => p.trim());
      if (parts.length === 2) {
        protocolShift = `${parts[1]} → ${parts[0]}`;
      }
    } else if (protocolShift.includes("->")) {
      const parts = protocolShift.split("->").map((p) => p.trim());
      if (parts.length === 2) {
        protocolShift = `${parts[1]} → ${parts[0]}`;
      }
    }
  }

  const absRtt = Math.abs(rttDeltaMs);

  let semanticExplanation = "";
  if (rttDeltaMs > 0) {
    // Target is SLOWER than Baseline (Regression)
    semanticExplanation = `Performance regressed in Session ${targetId} compared to Session ${baselineId}. Round-trip latency increased by ${absRtt} ms (${protocolShift}).`;
  } else if (rttDeltaMs < 0) {
    // Target is FASTER than Baseline (Improvement)
    semanticExplanation = `Performance improved significantly in Session ${targetId} compared to Session ${baselineId}. Round-trip latency decreased by ${absRtt} ms (${protocolShift}).`;
  } else {
    semanticExplanation = `No significant latency delta observed between Session #${baselineId} and Session #${targetId}.`;
  }

  return {
    rttDeltaMs,
    ttfbDeltaMs,
    protocolShift,
    semanticExplanation,
  };
}

function parseCompareHashParams(): { a: number; b: number } {
  if (typeof window === "undefined") return { a: 1, b: 2 };
  const hash = window.location.hash || "";
  const qIdx = hash.indexOf("?");
  if (qIdx === -1) return { a: 1, b: 2 };
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const a = parseSessionId(params.get("a") ?? "");
  const b = parseSessionId(params.get("b") ?? "");
  return { a: a > 0 ? a : 1, b: b > 0 ? b : 2 };
}

export function useCompareController() {
  const initial = parseCompareHashParams();
  const [sessionA, setSessionA] = useState<number>(initial.a);
  const [sessionB, setSessionB] = useState<number>(initial.b);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [diff, setDiff] = useState<SessionDiff | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const reqSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    void (async () => {
      try {
        const res = await query({ kind: "listSessions" });
        if (mountedRef.current && res?.kind === "sessions" && Array.isArray(res.sessions)) {
          setSessions(res.sessions);
        }
      } catch {
        // Session picker suggestions are best-effort; manual ID entry stays available.
      }
    })();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runCompareWithIds = useCallback(
    async (a: number, b: number) => {
      setNotice(null);

      if (a <= 0 || b <= 0) {
        setNotice("errors.err_positive");
        return;
      }

      if (a === b) {
        setNotice("errors.err_different");
        return;
      }

      const seq = ++reqSeqRef.current;
      setIsComparing(true);
      setAnnouncement(`Comparing Session #${a} vs Session #${b}...`);

      try {
        const res = await query({
          kind: "compareSessions",
          session_id_a: a,
          session_id_b: b,
        });

        if (!mountedRef.current || seq !== reqSeqRef.current) return;

        if (res.kind === "sessionDiff") {
          const raw = res.diff;
          if (raw.rttDeltaMs == null || raw.ttfbDeltaMs == null) {
            setDiff(null);
            setNotice("Comparison response was incomplete (missing RTT/TTFB delta metrics).");
            return;
          }
          const rawRtt = Number(raw.rttDeltaMs);
          const rawTtfb = Number(raw.ttfbDeltaMs);
          const rawProto = raw.protocolShift || "Unchanged";
          const rttDeltaMs = Math.round(rawRtt * 10) / 10;
          const ttfbDeltaMs = Math.round(rawTtfb * 10) / 10;

          const normalizedDiff: SessionDiff = {
            sessionIdA: a,
            sessionIdB: b,
            rttDeltaMs,
            ttfbDeltaMs,
            protocolShift: rawProto,
            semanticExplanation: raw.semanticExplanation || "",
            confidence: String(raw.confidence || "UNAVAILABLE").toUpperCase(),
            evidence: Array.isArray(raw.evidence) ? raw.evidence : [],
          };

          setDiff(normalizedDiff);
          setAnnouncement(
            `Comparison complete: RTT delta ${rttDeltaMs}ms, TTFB delta ${ttfbDeltaMs}ms.`
          );
        } else {
          setNotice("Unexpected response kind from backend.");
        }
      } catch (e) {
        if (!mountedRef.current || seq !== reqSeqRef.current) return;
        const errMsg = e instanceof Error ? e.message : String(e);
        setNotice(errMsg);
        setAnnouncement(`Comparison failed: ${errMsg}`);
      } finally {
        if (seq === reqSeqRef.current) {
          setIsComparing(false);
        }
      }
    },
    []
  );

  const runCompare = useCallback(() => {
    return runCompareWithIds(sessionA, sessionB);
  }, [runCompareWithIds, sessionA, sessionB]);

  const swapSessions = useCallback(() => {
    const nextA = sessionB;
    const nextB = sessionA;
    const hadDiff = Boolean(diff);

    setSessionA(nextA);
    setSessionB(nextB);
    setDiff(null);
    setAnnouncement(`Swapped baseline (Session #${nextA}) and target (Session #${nextB}).`);

    if (hadDiff) {
      void runCompareWithIds(nextA, nextB);
    }
  }, [diff, runCompareWithIds, sessionA, sessionB]);

  const clearDiff = useCallback(() => {
    setDiff(null);
    setNotice(null);
    setAnnouncement("Comparison report cleared.");
  }, []);

  return {
    sessionA,
    setSessionA,
    sessionB,
    setSessionB,
    sessions,
    diff,
    isComparing,
    notice,
    setNotice,
    announcement,
    actions: {
      swapSessions,
      runCompare,
      clearDiff,
    },
  };
}
