import { memo, useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type {
  DiagnosticChain as DiagnosticChainData,
  DiagnosticChainStageKind,
  DiagnosticStageNode,
  DiagnosticStageStatus,
  EvidenceRef,
  MeasurementState,
  StageProbeResult,
} from "@netpulse/contract";
import { query } from "../ipc";
import { isValidProbeTarget } from "../utils/probeTarget";
import { Icon, type IconName } from "../icons";

export interface DiagnosticChainProps {
  variant: "strip" | "card";
  chain?: DiagnosticChainData | null;
  onSelectStage?: (stage: DiagnosticStageNode) => void;
  onNavigateToEvidence?: (ref: EvidenceRef) => void;
  onRunProbe?: (
    stageKind: DiagnosticChainStageKind,
    target?: string | null
  ) => Promise<StageProbeResult | null> | void;
  probeResult?: StageProbeResult | null;
  probeState?: {
    running: boolean;
    result: StageProbeResult | null;
  };
}

interface StageDefinition {
  kind: DiagnosticChainStageKind;
  defaultLabel: string;
  compactLabel: string;
  defaultDescription: string;
  icon: IconName;
}

const ORDERED_STAGES: StageDefinition[] = [
  { kind: "device", defaultLabel: "Device", compactLabel: "Device", defaultDescription: "Local OS network stack", icon: "cpu" },
  { kind: "interface", defaultLabel: "Interface", compactLabel: "Interface", defaultDescription: "Network adapter & driver", icon: "wifi" },
  { kind: "router", defaultLabel: "Router", compactLabel: "Gateway", defaultDescription: "Local gateway / first hop", icon: "router" },
  { kind: "isp", defaultLabel: "ISP", compactLabel: "ISP", defaultDescription: "Upstream internet provider", icon: "globe" },
  { kind: "dns", defaultLabel: "DNS", compactLabel: "DNS", defaultDescription: "Domain name resolution resolver", icon: "database" },
  { kind: "cdn", defaultLabel: "CDN", compactLabel: "CDN", defaultDescription: "Content delivery network edge", icon: "layers" },
  { kind: "destination", defaultLabel: "Destination", compactLabel: "Destination", defaultDescription: "Target server / remote endpoint", icon: "server" },
];

export function isProbeableStage(stageKind: string): boolean {
  return ["destination", "dns", "cdn", "isp", "router"].includes(stageKind.toLowerCase());
}

export function validateProbeTargetDetailed(
  target: string,
  t: (key: string, fallback: string) => string = (_, fb) => fb
): { valid: boolean; error?: string } {
  const trimmed = target.trim();
  if (!trimmed) {
    return { valid: false, error: t("diagnostic_chain.errors.target_empty", "Target address cannot be empty") };
  }
  if (trimmed.length > 253) {
    return {
      valid: false,
      error: t("diagnostic_chain.errors.target_too_long", "Target exceeds maximum length of 253 characters"),
    };
  }
  const ipv4Parts = trimmed.split(".");
  if (ipv4Parts.length === 4 && ipv4Parts.every((part) => /^\d+$/.test(part))) {
    const allOctetsValid = ipv4Parts.every((part) => {
      const num = parseInt(part, 10);
      return num >= 0 && num <= 255 && String(num) === part;
    });
    return allOctetsValid
      ? { valid: true }
      : {
          valid: false,
          error: t(
            "diagnostic_chain.errors.ipv4_octets",
            "IPv4 octets must be numbers between 0 and 255 with no leading zeros"
          ),
        };
  }
  if (trimmed.includes(":")) {
    return isValidProbeTarget(trimmed)
      ? { valid: true }
      : {
          valid: false,
          error: t("diagnostic_chain.errors.ipv6_invalid", "Target must be a valid IPv6 address"),
        };
  }
  const labels = trimmed.split(".");
  const lastLabel = labels[labels.length - 1];
  if (labels.length > 1 && lastLabel && /^\d+$/.test(lastLabel)) {
    return {
      valid: false,
      error: t("diagnostic_chain.errors.tld_numeric", "Top-level domain cannot be all-numeric"),
    };
  }
  if (isValidProbeTarget(trimmed)) {
    return { valid: true };
  }
  return {
    valid: false,
    error: t(
      "diagnostic_chain.errors.target_invalid",
      "Target must be a valid IPv4 address, IPv6 address, or RFC 1123 hostname"
    ),
  };
}

function statusGlyph(status: DiagnosticStageStatus | "unmeasured"): string {
  switch (status) {
    case "healthy":
      return "✓";
    case "degraded":
      return "⚠";
    case "investigate":
      return "✕";
    default:
      return "—";
  }
}

function stripStatusText(status: DiagnosticStageStatus | "unmeasured"): string {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "degraded":
      return "Degraded";
    case "investigate":
      return "Investigate";
    case "not_measurable":
      return "Not Measurable";
    default:
      return "Unmeasured";
  }
}

function stripStatusVariant(status: DiagnosticStageStatus | "unmeasured"): string {
  switch (status) {
    case "healthy":
      return "healthy";
    case "degraded":
      return "warning";
    case "investigate":
      return "finding";
    default:
      return "muted";
  }
}

function measurementLabel(state: MeasurementState): string {
  switch (state) {
    case "observed":
      return "Observed";
    case "inferred":
      return "Inferred";
    case "not_measurable":
      return "Not Measurable";
    default:
      return "Unobserved";
  }
}

function measurementVariant(state: MeasurementState): string {
  switch (state) {
    case "observed":
      return "healthy";
    case "inferred":
      return "spike";
    default:
      return "idle";
  }
}

function formatLatency(ms: number): string {
  return `${ms < 1 ? ms.toFixed(1) : Math.round(ms)} ms`;
}

export const DiagnosticChain = memo(function DiagnosticChain({
  variant,
  chain,
  onSelectStage,
  onNavigateToEvidence,
  onRunProbe,
  probeResult,
  probeState,
}: DiagnosticChainProps) {
  const { t } = useTranslation(["monitoring", "common"]);
  const [selectedKind, setSelectedKind] = useState<DiagnosticChainStageKind | null>(null);
  const [probingStage, setProbingStage] = useState<DiagnosticChainStageKind | null>(null);
  const [probeResults, setProbeResults] = useState<
    Partial<Record<DiagnosticChainStageKind, StageProbeResult>>
  >({});
  const [probeError, setProbeError] = useState<string | null>(null);
  const [customTarget, setCustomTarget] = useState("");
  const [targetError, setTargetError] = useState<string | null>(null);
  const customTargetInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const stageMap = new Map<DiagnosticChainStageKind, DiagnosticStageNode>();
  if (chain?.stages) {
    for (const s of chain.stages) stageMap.set(s.stage, s);
  }

  const selectedNode = selectedKind ? stageMap.get(selectedKind) ?? null : null;
  const selectedDef = selectedKind
    ? ORDERED_STAGES.find((s) => s.kind === selectedKind) ?? null
    : null;
  const selectedDefaultTarget = selectedNode?.affected_targets?.[0] ?? "";

  // Reset target input ONLY when switching selected stage — never wipe user typing on live polls.
  useEffect(() => {
    setCustomTarget(selectedDefaultTarget);
    setTargetError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKind]);

  useEffect(() => {
    if (!selectedKind) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const prev = selectedKind;
        setSelectedKind(null);
        tabRefs.current.get(prev)?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedKind]);

  const controlledResult = probeState?.result ?? probeResult ?? null;
  const activeProbeResult =
    controlledResult && controlledResult.stage === selectedKind
      ? controlledResult
      : selectedKind
      ? probeResults[selectedKind] ?? null
      : null;
  const isRunning = Boolean(probeState?.running) || (selectedKind !== null && probingStage === selectedKind);

  const runProbeForStage = async (stageKind: DiagnosticChainStageKind, target?: string | null) => {
    setProbingStage(stageKind);
    setProbeError(null);
    try {
      let result: StageProbeResult | null = null;
      if (onRunProbe) {
        const res = await onRunProbe(stageKind, target);
        result = res ?? null;
      } else {
        const res = await query({ kind: "runStageProbe", stage: stageKind, target: target ?? null });
        if (res.kind === "stageProbeResult") result = res.result;
      }
      if (result) {
        setProbeResults((prev) => ({ ...prev, [stageKind]: result! }));
      }
    } catch (err: any) {
      setProbeError(err?.message || String(err));
    } finally {
      setProbingStage(null);
    }
  };

  if (variant === "card") {
    const stages = chain?.stages ?? [];
    if (stages.length === 0) return null;

    const getCardStatusClass = (status: string) =>
      `np-diagnostic-chain__node--${
        ["healthy", "degraded", "investigate", "not_measurable"].includes(status) ? status : "unknown"
      }`;
    const getCardBadgeClass = (status: string) =>
      `np-diagnostic-chain__node-status--${
        ["healthy", "degraded", "investigate", "not_measurable"].includes(status) ? status : "unknown"
      }`;
    const formatCardStatus = (status: string) => {
      switch (status) {
        case "healthy":
          return t("diagnostic_chain.statuses.nominal", "Nominal");
        case "degraded":
          return t("diagnostic_chain.statuses.degraded", "Degraded");
        case "investigate":
          return t("diagnostic_chain.statuses.investigate", "Investigate");
        case "not_measurable":
          return t("diagnostic_chain.statuses.not_measurable", "Not Measurable");
        default:
          return t("diagnostic_chain.statuses.unknown", "Unknown");
      }
    };
    const formatStageLabel = (kind: string, fallback: string) =>
      t(`diagnostic_chain.stages.${kind}` as any, fallback);

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let targetIndex: number | null = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        targetIndex = (currentIndex + 1) % stages.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        targetIndex = (currentIndex - 1 + stages.length) % stages.length;
      } else if (e.key === "Home") {
        e.preventDefault();
        targetIndex = 0;
      } else if (e.key === "End") {
        e.preventDefault();
        targetIndex = stages.length - 1;
      }
      if (targetIndex !== null) {
        const nextStage = stages[targetIndex];
        if (nextStage) {
          setSelectedKind(nextStage.stage);
          const btn = tabRefs.current.get(nextStage.stage);
          btn?.focus();
          btn?.scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "nearest" });
        }
      }
    };

    const handleQuickProbe = () => {
      if (!selectedNode || isRunning) return;
      const target = selectedNode.affected_targets?.[0];
      if (target && target.trim()) {
        setTargetError(null);
        void runProbeForStage(selectedNode.stage, target);
      } else {
        setTargetError(t("diagnostic_chain.errors.specify_target", "Please specify a probe target address"));
        customTargetInputRef.current?.focus();
      }
    };

    return (
      <section
        className="np-diagnostic-chain"
        aria-label={t("diagnostic_chain.title", "End-to-End Diagnostic Chain")}
      >
        <div className="np-diagnostic-chain__header">
          <div className="np-diagnostic-chain__title">
            <Icon name="activity" style={{ width: 18, height: 18, color: "var(--np-accent)" }} />
            <span>{t("diagnostic_chain.title", "Diagnostic Chain")}</span>
          </div>
          <span className="np-diagnostic-chain__subtitle">
            {t("diagnostic_chain.subtitle", "Evidence-grounded hop analysis · Passive telemetry")}
          </span>
        </div>

        <div
          className="np-diagnostic-chain__track"
          role="tablist"
          aria-label={t("diagnostic_chain.hops_aria_label", "Diagnostic Hops")}
          aria-orientation="horizontal"
        >
          {stages.map((stage, idx) => {
            const isSelected = selectedNode?.stage === stage.stage;
            const iconName =
              ORDERED_STAGES.find((s) => s.kind === stage.stage)?.icon ?? "activity";
            const isRoving = isSelected || (selectedKind === null && idx === 0);
            return (
              <button
                key={stage.stage}
                ref={(el) => {
                  if (el) tabRefs.current.set(stage.stage, el);
                  else tabRefs.current.delete(stage.stage);
                }}
                id={`diagnostic-tab-${stage.stage}`}
                type="button"
                role="tab"
                tabIndex={isRoving ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={isSelected ? "diagnostic-chain-drawer" : undefined}
                className={`np-diagnostic-chain__node ${getCardStatusClass(stage.status)} ${
                  isSelected ? "np-diagnostic-chain__node--selected" : ""
                }`}
                onClick={() =>
                  setSelectedKind((prev) => (prev === stage.stage ? null : stage.stage))
                }
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                <div className="np-diagnostic-chain__node-icon-wrapper">
                  <Icon name={iconName} style={{ width: 18, height: 18 }} />
                </div>
                <span className="np-diagnostic-chain__node-label">
                  {formatStageLabel(stage.stage, stage.label)}
                </span>
                <span className={`np-diagnostic-chain__node-status ${getCardBadgeClass(stage.status)}`}>
                  {formatCardStatus(stage.status)}
                </span>
                <span style={{ fontSize: "var(--np-fs-2xs)", color: "var(--np-text-mute)" }}>
                  {t(`diagnostic_chain.measurements.${stage.measurement_state}` as any, measurementLabel(stage.measurement_state))}
                </span>
              </button>
            );
          })}
        </div>

        {selectedNode && (
          <div
            id="diagnostic-chain-drawer"
            className="np-diagnostic-chain__drawer"
            role="region"
            aria-label={t("diagnostic_chain.inspection_aria_label", {
              stage: formatStageLabel(selectedNode.stage, selectedNode.label),
              defaultValue: `${formatStageLabel(selectedNode.stage, selectedNode.label)} Inspection`,
            })}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "var(--np-2)" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--np-2)", marginBottom: "4px" }}>
                  <span style={{ fontWeight: "var(--np-fw-bold)", fontSize: "var(--np-fs-md)", color: "var(--np-text)" }}>
                    {formatStageLabel(selectedNode.stage, selectedNode.label)}
                  </span>
                  <span className={`np-diagnostic-chain__node-status ${getCardBadgeClass(selectedNode.status)}`}>
                    {formatCardStatus(selectedNode.status)}
                  </span>
                  <span style={{ fontSize: "var(--np-fs-xs)", color: "var(--np-text-dim)" }}>
                    [{t(`diagnostic_chain.measurements.${selectedNode.measurement_state}` as any, measurementLabel(selectedNode.measurement_state))}]
                  </span>
                </div>
                <p style={{ margin: "4px 0 0 0", fontSize: "var(--np-fs-sm)", color: "var(--np-text)" }}>
                  {selectedNode.summary}
                </p>
                {selectedNode.detail && (
                  <p style={{ margin: "4px 0 0 0", fontSize: "var(--np-fs-xs)", color: "var(--np-text-dim)" }}>
                    {selectedNode.detail}
                  </p>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "var(--np-2)" }}>
                {onRunProbe && isProbeableStage(selectedNode.stage) && (
                  <button
                    type="button"
                    className="np-monitor-icon-btn"
                    onClick={handleQuickProbe}
                    disabled={isRunning}
                    aria-busy={isRunning}
                    style={{ gap: "6px", padding: "6px 12px", fontSize: "var(--np-fs-xs)" }}
                  >
                    <Icon name="crosshair" style={{ width: 14, height: 14 }} />
                    <span>
                      {isRunning
                        ? t("diagnostic_chain.probing", "Probing...")
                        : t("diagnostic_chain.run_active_probe", "Run Active Probe")}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="np-monitor-icon-btn"
                  onClick={() => {
                    const prev = selectedKind;
                    setSelectedKind(null);
                    if (prev) tabRefs.current.get(prev)?.focus();
                  }}
                  aria-label={t("diagnostic_chain.close_inspection", "Close stage inspection")}
                >
                  <Icon name="close" style={{ width: 14, height: 14 }} />
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--np-3)", marginTop: "var(--np-2)" }}>
              {selectedNode.latency_ms !== undefined && selectedNode.latency_ms !== null && (
                <div style={{ background: "var(--np-surface-recessed)", padding: "8px 12px", borderRadius: "var(--np-radius-xs)", border: "1px solid var(--np-border)", boxShadow: "var(--np-neu-inset)" }}>
                  <span style={{ fontSize: "var(--np-fs-2xs)", textTransform: "uppercase", color: "var(--np-text-mute)", fontWeight: "var(--np-fw-semibold)" }}>
                    {t("diagnostic_chain.measured_latency", "Measured Latency")}
                  </span>
                  <div style={{ fontSize: "var(--np-fs-base)", fontFamily: "var(--np-font-mono)", fontWeight: "var(--np-fw-bold)", color: "var(--np-text)" }}>
                    {selectedNode.latency_ms.toFixed(1)} ms
                  </div>
                </div>
              )}

              {selectedNode.affected_targets && selectedNode.affected_targets.length > 0 && (
                <div style={{ background: "var(--np-surface-recessed)", padding: "8px 12px", borderRadius: "var(--np-radius-xs)", border: "1px solid var(--np-border)", boxShadow: "var(--np-neu-inset)" }}>
                  <span style={{ fontSize: "var(--np-fs-2xs)", textTransform: "uppercase", color: "var(--np-text-mute)", fontWeight: "var(--np-fw-semibold)" }}>
                    {t("diagnostic_chain.identified_endpoints", "Identified Endpoints")}
                  </span>
                  <div style={{ fontSize: "var(--np-fs-xs)", fontFamily: "var(--np-font-mono)", color: "var(--np-text-dim)" }}>
                    {selectedNode.affected_targets.slice(0, 3).join(", ")}
                    {selectedNode.affected_targets.length > 3 ? ` +${selectedNode.affected_targets.length - 3} more` : ""}
                  </div>
                </div>
              )}

              {selectedNode.evidence && selectedNode.evidence.length > 0 && onNavigateToEvidence && selectedNode.evidence[0] && (
                <div style={{ background: "var(--np-surface-recessed)", padding: "8px 12px", borderRadius: "var(--np-radius-xs)", border: "1px solid var(--np-border)", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "var(--np-neu-inset)" }}>
                  <div>
                    <span style={{ fontSize: "var(--np-fs-2xs)", textTransform: "uppercase", color: "var(--np-text-mute)", fontWeight: "var(--np-fw-semibold)" }}>
                      {t("diagnostic_chain.evidence_backing", "Evidence Backing")}
                    </span>
                    <div style={{ fontSize: "var(--np-fs-xs)", color: "var(--np-text)" }}>
                      {selectedNode.evidence.length === 1
                        ? t("diagnostic_chain.flow_sample", { count: 1, defaultValue: "1 flow sample" })
                        : t("diagnostic_chain.flow_samples", { count: selectedNode.evidence.length, defaultValue: `${selectedNode.evidence.length} flow samples` })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="np-monitor-icon-btn"
                    onClick={() => {
                      const ev = selectedNode.evidence[0];
                      if (ev) onNavigateToEvidence(ev);
                    }}
                    style={{ fontSize: "var(--np-fs-2xs)", padding: "4px 8px" }}
                  >
                    <span>{t("diagnostic_chain.drill_down", "Drill Down")}</span>
                    <Icon name="arrowRight" style={{ width: 12, height: 12, marginLeft: 4 }} />
                  </button>
                </div>
              )}

              {onRunProbe && (
                <div style={{ background: "var(--np-surface-recessed)", padding: "12px 14px", borderRadius: "var(--np-radius-xs)", border: "1px solid var(--np-border)", boxShadow: "var(--np-neu-inset)", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "var(--np-fs-2xs)", textTransform: "uppercase", color: "var(--np-text-mute)", fontWeight: "var(--np-fw-semibold)" }}>
                        {t("diagnostic_chain.active_stage_probe", "Active Stage Probe")}
                      </span>
                      <span style={{ fontSize: "var(--np-fs-2xs)", padding: "2px 6px", borderRadius: "var(--np-radius-xs)", background: isProbeableStage(selectedNode.stage) ? "var(--np-surface-raised)" : "var(--np-surface-1)", color: isProbeableStage(selectedNode.stage) ? "var(--np-accent)" : "var(--np-text-mute)", fontFamily: "var(--np-font-mono)", fontWeight: 600 }}>
                        {isProbeableStage(selectedNode.stage)
                          ? t("diagnostic_chain.probeable", "PROBEABLE")
                          : t("diagnostic_chain.non_probeable", "NON-PROBEABLE")}
                      </span>
                    </div>
                    <div style={{ fontSize: "var(--np-fs-xs)", color: "var(--np-text-dim)", marginTop: "2px" }}>
                      {isProbeableStage(selectedNode.stage)
                        ? t("diagnostic_chain.probe_desc_probeable", "Execute on-demand diagnostic probe against this stage target")
                        : t("diagnostic_chain.probe_desc_non_probeable", "Local host OS and physical interface stages are evaluated from local kernel state and cannot be queried via network probes.")}
                    </div>
                  </div>

                  {isProbeableStage(selectedNode.stage) && (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ fontSize: "var(--np-fs-xs)", color: "var(--np-text-mute)", display: "flex", justifyContent: "space-between" }}>
                          <span>{t("diagnostic_chain.probe_target_label", "Probe Target (Default or Override):")}</span>
                          {targetError && (
                            <span style={{ color: "var(--np-sem-failure)", fontWeight: 500 }} role="alert">
                              {targetError}
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <input
                            ref={customTargetInputRef}
                            data-testid="stage-probe-target-input"
                            type="text"
                            value={customTarget}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomTarget(val);
                              if (!val.trim()) setTargetError(null);
                              else {
                                const v = validateProbeTargetDetailed(val, (k, fb) => t(k as any, fb));
                                setTargetError(v.valid ? null : (v.error ?? t("diagnostic_chain.errors.invalid_target", "Invalid target")));
                              }
                            }}
                            placeholder={selectedNode.affected_targets?.[0] || t("diagnostic_chain.target_placeholder", "e.g. 1.1.1.1, router IP, or domain")}
                            style={{
                              flex: 1,
                              background: "var(--np-surface-raised, var(--np-surface-1))",
                              color: "var(--np-text)",
                              border: targetError ? "1px solid var(--np-sem-failure)" : "1px solid var(--np-border)",
                              borderRadius: "var(--np-radius-xs)",
                              padding: "6px 10px",
                              fontSize: "var(--np-fs-xs)",
                              fontFamily: "var(--np-font-mono)",
                              outline: "none",
                              boxShadow: "var(--np-neu-inset)",
                            }}
                          />
                          <button
                            type="button"
                            className="np-monitor-time-btn"
                            disabled={isRunning || Boolean(targetError) || (!customTarget.trim() && !selectedNode.affected_targets?.[0])}
                            onClick={() => {
                              const effectiveTarget = customTarget.trim() || selectedNode.affected_targets?.[0];
                              if (effectiveTarget) {
                                const v = validateProbeTargetDetailed(effectiveTarget, (k, fb) => t(k as any, fb));
                                if (!v.valid) {
                                  setTargetError(v.error ?? t("diagnostic_chain.errors.invalid_target", "Invalid target"));
                                  return;
                                }
                              }
                              void runProbeForStage(selectedNode.stage, effectiveTarget);
                            }}
                            style={{ fontSize: "var(--np-fs-xs)", padding: "6px 12px", display: "flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}
                          >
                            <Icon name="zap" style={{ width: 12, height: 12 }} />
                            <span>
                              {isRunning
                                ? t("diagnostic_chain.probing", "Probing...")
                                : t("diagnostic_chain.run_stage_probe", "Run Stage Probe")}
                            </span>
                          </button>
                        </div>
                      </div>

                      {activeProbeResult && (
                        <div style={{ marginTop: "4px", padding: "8px 10px", borderRadius: "var(--np-radius-xs)", background: "var(--np-surface-raised, var(--np-surface-1))", border: "1px solid var(--np-border)", fontSize: "var(--np-fs-xs)", display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span style={{ fontWeight: 600, color: "var(--np-text)" }}>
                              {activeProbeResult.probe_type} ({activeProbeResult.status?.toUpperCase() ?? "UNKNOWN"})
                            </span>
                            {activeProbeResult.latency_ms != null && (
                              <span style={{ fontFamily: "var(--np-font-mono)", color: "var(--np-accent)" }}>
                                {activeProbeResult.latency_ms.toFixed(1)} ms
                              </span>
                            )}
                          </div>
                          <div style={{ color: "var(--np-text-dim)" }}>{activeProbeResult.summary}</div>
                          {activeProbeResult.details && activeProbeResult.details.length > 0 && (
                            <div style={{ marginTop: "4px", display: "flex", flexDirection: "column", gap: "2px", fontSize: "var(--np-fs-2xs)", color: "var(--np-text-mute)", fontFamily: "var(--np-font-mono)" }}>
                              {activeProbeResult.details.map((d, i) => (
                                <div key={i}>{d}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {probeError && (
                        <div role="alert" style={{ color: "var(--np-sem-failure)", fontSize: "var(--np-fs-xs)" }}>
                          Probe error: {probeError}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }

  // Strip variant (Dashboard)
  return (
    <nav className="np-diag-chain" aria-label="7-Stage Diagnostic Telemetry Chain">
      <div className="np-diag-chain__track">
        {ORDERED_STAGES.map((def, idx) => {
          const node = stageMap.get(def.kind);
          const status = node?.status ?? "unmeasured";
          const fullLabel = node?.label || def.defaultLabel;
          const latencyText = typeof node?.latency_ms === "number" ? formatLatency(node.latency_ms) : null;
          const statusLabel = stripStatusText(status);
          const variantClass = stripStatusVariant(status);
          const isInspected = selectedKind === def.kind;
          const ariaLabel = `${fullLabel} — Status: ${statusLabel}${latencyText ? ` — Latency: ${latencyText}` : ""} — ${node?.summary || def.defaultDescription}`;

          return (
            <div key={def.kind} className="np-diag-chain__item">
              <button
                ref={(el) => {
                  if (el) tabRefs.current.set(def.kind, el);
                  else tabRefs.current.delete(def.kind);
                }}
                type="button"
                className={`np-diag-chain__node np-diag-chain__node--${variantClass}${isInspected ? " np-diag-chain__node--active" : ""}`}
                title={fullLabel}
                aria-label={ariaLabel}
                aria-expanded={isInspected}
                aria-controls="stage-inspector-drawer"
                onClick={() => {
                  if (selectedKind === def.kind) {
                    setSelectedKind(null);
                  } else {
                    setSelectedKind(def.kind);
                    setProbeError(null);
                    if (node) onSelectStage?.(node);
                  }
                }}
              >
                <span className="np-diag-chain__glyph" aria-hidden="true">
                  {statusGlyph(status)}
                </span>
                <div className="np-diag-chain__meta">
                  <span className="np-diag-chain__label">{def.compactLabel}</span>
                  <span className="np-diag-chain__status-row">
                    <span className={`np-diag-chain__status-badge np-diag-chain__status-badge--${variantClass}`}>
                      {statusLabel}
                    </span>
                    {latencyText && <span className="np-diag-chain__latency">{latencyText}</span>}
                  </span>
                </div>
              </button>
              {idx < ORDERED_STAGES.length - 1 && (
                <span className="np-diag-chain__connector" aria-hidden="true">
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      {selectedDef && (
        <div
          id="stage-inspector-drawer"
          className="np-diag-chain__inspector"
          role="region"
          aria-label={`Inspection details for ${selectedNode?.label || selectedDef.defaultLabel}`}
        >
          <div className="np-diag-chain__inspector-head">
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <span className={`np-badge np-badge--${stripStatusVariant(selectedNode?.status ?? "unmeasured")}`}>
                ● {stripStatusText(selectedNode?.status ?? "unmeasured")}
              </span>
              {selectedNode?.measurement_state && (
                <span
                  className={`np-badge np-badge--${measurementVariant(selectedNode.measurement_state)}`}
                  data-testid="stage-measurement-badge"
                  title={`Measurement state: ${measurementLabel(selectedNode.measurement_state)}`}
                >
                  {measurementLabel(selectedNode.measurement_state)}
                </span>
              )}
              <strong style={{ fontSize: "0.85rem", color: "var(--np-text)" }}>
                {selectedNode?.label || selectedDef.defaultLabel} Stage Measurement
              </strong>
              {typeof selectedNode?.latency_ms === "number" && (
                <span style={{ fontSize: "0.75rem", fontFamily: "var(--np-font-mono)", color: "var(--np-text-dim)" }}>
                  (RTT: {formatLatency(selectedNode.latency_ms)})
                </span>
              )}
            </div>
            <button
              type="button"
              className="np-btn np-btn--ghost np-btn--xs"
              onClick={() => setSelectedKind(null)}
              aria-label="Close stage details"
              style={{ padding: "2px 6px", background: "transparent", border: "none", boxShadow: "none", color: "var(--np-text-dim)" }}
            >
              ✕
            </button>
          </div>

          <p style={{ margin: "0.35rem 0 0.5rem 0", fontSize: "0.8rem", color: "var(--np-text-dim)", lineHeight: 1.4 }}>
            {selectedNode?.summary || selectedDef.defaultDescription}
            {selectedNode?.detail ? ` — ${selectedNode.detail}` : selectedNode ? "" : " — No probe or passive telemetry recorded for this hop yet."}
          </p>

          {selectedNode?.affected_targets && selectedNode.affected_targets.length > 0 && (
            <div className="np-diag-chain__affected-targets" style={{ margin: "0.4rem 0 0.6rem 0", display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }} data-testid="stage-affected-targets">
              <span style={{ fontSize: "var(--np-fs-2xs)", color: "var(--np-text-dim)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Affected Targets:
              </span>
              <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                {selectedNode.affected_targets.map((target, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCustomTarget(target)}
                    title={`Click to set ${target} as probe target`}
                    style={{
                      fontSize: "var(--np-fs-2xs)",
                      fontFamily: "var(--np-font-mono)",
                      background: customTarget === target ? "var(--np-accent-soft)" : "var(--np-surface-1)",
                      padding: "2px 6px",
                      borderRadius: "var(--np-radius-xs)",
                      border: customTarget === target ? "1px solid var(--np-accent)" : "1px solid var(--np-hairline)",
                      color: customTarget === target ? "var(--np-accent)" : "var(--np-text)",
                      cursor: "pointer",
                    }}
                  >
                    {target}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            {isProbeableStage(selectedDef.kind) && (
              <input
                type="text"
                value={customTarget}
                onChange={(e) => {
                  setCustomTarget(e.target.value);
                  setTargetError(null);
                }}
                placeholder={selectedNode?.affected_targets?.[0] || "Target IP or hostname"}
                aria-label="Probe target"
                data-testid="stage-probe-target-input"
                style={{
                  fontSize: "var(--np-fs-xs)",
                  fontFamily: "var(--np-font-mono)",
                  background: "var(--np-surface-1)",
                  color: "var(--np-text)",
                  border: "1px solid var(--np-hairline)",
                  borderRadius: "var(--np-radius-xs)",
                  padding: "3px 8px",
                  width: "170px",
                }}
              />
            )}

            <button
              type="button"
              className="np-btn np-btn--xs"
              onClick={() => {
                const target = customTarget.trim() || selectedNode?.affected_targets?.[0] || null;
                void runProbeForStage(selectedDef.kind, target);
              }}
              disabled={isRunning}
              aria-busy={isRunning}
              data-testid="run-stage-probe-btn"
              style={{ fontSize: "var(--np-fs-xs)", padding: "4px 10px", border: "1px solid var(--np-hairline)" }}
            >
              {isRunning ? "Probing Stage..." : "Run Stage Probe"}
            </button>

            {selectedNode?.evidence && selectedNode.evidence.length > 0 && onNavigateToEvidence && (
              <button
                type="button"
                className="np-btn np-btn--primary np-btn--xs"
                onClick={() => onNavigateToEvidence(selectedNode.evidence[0]!)}
                style={{ fontSize: "var(--np-fs-xs)", padding: "4px 10px" }}
              >
                Inspect Stage Evidence ({selectedNode.evidence[0]!.kind} #{selectedNode.evidence[0]!.id}) →
              </button>
            )}
          </div>

          {activeProbeResult && (
            <div className="np-diag-chain__probe-result" style={{ marginTop: "0.6rem", padding: "0.5rem 0.75rem", background: "var(--np-surface-1)", border: "1px solid var(--np-hairline)", borderRadius: "var(--np-radius-sm)", fontSize: "var(--np-fs-xs)" }} data-testid="stage-probe-result">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem", flexWrap: "wrap", gap: "0.4rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <strong style={{ color: "var(--np-text)" }}>{activeProbeResult.probe_type}</strong>
                  <span className={`np-badge np-badge--${activeProbeResult.status === "success" ? "healthy" : activeProbeResult.status === "degraded" ? "spike" : "finding"}`}>
                    {activeProbeResult.status.replace(/_/g, " ").toUpperCase()}
                  </span>
                  {activeProbeResult.target && (
                    <span style={{ fontFamily: "var(--np-font-mono)", color: "var(--np-text-dim)", fontSize: "var(--np-fs-2xs)" }}>
                      ({activeProbeResult.target})
                    </span>
                  )}
                </div>
                {typeof activeProbeResult.latency_ms === "number" && (
                  <span style={{ fontFamily: "var(--np-font-mono)", color: "var(--np-accent)", fontWeight: 600 }}>
                    {activeProbeResult.latency_ms.toFixed(1)} ms
                  </span>
                )}
              </div>
              <p style={{ margin: "0.2rem 0", color: "var(--np-text-dim)", lineHeight: 1.4 }}>
                {activeProbeResult.summary}
              </p>
              {activeProbeResult.details && activeProbeResult.details.length > 0 && (
                <ul style={{ margin: "0.3rem 0 0 0", paddingLeft: "1.2rem", color: "var(--np-text-mute)", fontSize: "var(--np-fs-2xs)", fontFamily: "var(--np-font-mono)" }}>
                  {activeProbeResult.details.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {probeError && (
            <div role="alert" style={{ marginTop: "0.5rem", padding: "0.4rem 0.6rem", color: "var(--np-sem-failure)", background: "var(--np-finding-soft)", borderRadius: "var(--np-radius-xs)", fontSize: "var(--np-fs-xs)" }} data-testid="stage-probe-error">
              Probe error: {probeError}
            </div>
          )}
        </div>
      )}
    </nav>
  );
});
