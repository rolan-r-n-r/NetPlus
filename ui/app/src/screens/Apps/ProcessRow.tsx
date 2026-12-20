import { useState, useMemo, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { humanBytes } from "@netpulse/viz";
import type { FlowDetail } from "@netpulse/contract";
import { query } from "../../ipc";
import type { GroupedProcess } from "../../hooks/useAppsController";
import { Icon } from "../../icons";

export interface ProcessRowProps {
  group: GroupedProcess;
  isExpanded: boolean;
  onToggleExpand: (groupKey: string) => void;
  onInspectFlow: (flowId: number) => void;
  inspectedFlowId?: number | null;
  onCloseInspect?: () => void;
}

export interface FlowInspectionDetails {
  flowId: number;
  protocol: string;
  sourceAddress: string;
  sourcePort: number | null;
  destinationAddress: string;
  destinationPort: number | null;
  sourceSocket: string;
  destinationSocket: string;
  fiveTuple: string;
  state: string;
  bytes: number | null;
  packets: number | null;
  rttEstimate: string;
  direction: string;
  classification: string;
  hasExactConduit: boolean;
}

export function parseSocketEndpoint(raw?: string): { address: string; port: number | null } {
  if (!raw || !raw.trim()) return { address: "Unavailable", port: null };
  const trimmed = raw.trim();
  // Bracketed IPv6: [2001:db8::1]:8080 or [2001:db8::1]
  const bracketMatch = trimmed.match(/^\[([^\]]+)\](?::(\d+))?$/);
  if (bracketMatch) {
    return {
      address: bracketMatch[1] || trimmed,
      port: bracketMatch[2] ? parseInt(bracketMatch[2], 10) : null,
    };
  }
  // Standard IPv4 or hostname with port (exactly one colon)
  const colonCount = (trimmed.match(/:/g) || []).length;
  if (colonCount === 1) {
    const [host, portStr] = trimmed.split(":");
    const parsedPort = portStr ? parseInt(portStr, 10) : NaN;
    if (!isNaN(parsedPort) && parsedPort > 0 && parsedPort <= 65535) {
      return { address: host || trimmed, port: parsedPort };
    }
  }
  return { address: trimmed, port: null };
}

export function formatSocketAddr(address: string, port: number | null): string {
  if (address === "Unavailable") return "Unavailable";
  if (port === null) return address;
  if (address.includes(":") && !address.startsWith("[")) {
    return `[${address}]:${port}`;
  }
  return `${address}:${port}`;
}

export function resolveFlowDetails(
  flowId: number,
  group: GroupedProcess,
  t?: (key: any, options?: any) => any
): FlowInspectionDetails {
  // Match ONLY conduits explicitly linked to this flowId (never fabricate or modulo-assign).
  const conduits = Array.isArray(group.lineage) ? group.lineage : [];
  const conduit = conduits.find((c: any) => {
    if (c.flow_id != null && Number(c.flow_id) === flowId) return true;
    if (c.flowId != null && Number(c.flowId) === flowId) return true;
    if (Array.isArray(c.flow_ids) && c.flow_ids.map(Number).includes(flowId)) return true;
    if (Array.isArray(c.flowIds) && c.flowIds.map(Number).includes(flowId)) return true;
    return false;
  });

  // 2. Source socket & port (observed only — never synthesize IPs or ephemeral ports)
  const parsedSource = parseSocketEndpoint(conduit?.source);
  const sourceAddress = parsedSource.address;
  const rawSrcPort =
    parsedSource.port ??
    (conduit as any)?.src_port ??
    (conduit as any)?.srcPort ??
    (conduit as any)?.source_port ??
    null;
  const sourcePort =
    rawSrcPort != null && Number.isFinite(Number(rawSrcPort)) ? Number(rawSrcPort) : null;
  const sourceSocket = formatSocketAddr(sourceAddress, sourcePort);

  // 3. Destination socket & port (observed only — never guess from protocol name)
  const parsedDest = parseSocketEndpoint(conduit?.destination);
  const destinationAddress = parsedDest.address;
  const rawDstPort =
    parsedDest.port ??
    (conduit as any)?.dst_port ??
    (conduit as any)?.dstPort ??
    (conduit as any)?.destination_port ??
    null;
  const destinationPort =
    rawDstPort != null && Number.isFinite(Number(rawDstPort)) ? Number(rawDstPort) : null;
  const destinationSocket = formatSocketAddr(destinationAddress, destinationPort);

  // 4. Protocol & 5-tuple
  const protocol = conduit?.protocol || "Unavailable";
  const fiveTuple = conduit
    ? `${sourceSocket} → ${destinationSocket} (${protocol})`
    : "Unavailable in snapshot metadata";

  // 5. Connection state (observed only; normalize "established" casing)
  const rawState =
    (conduit as any)?.state ||
    (conduit as any)?.tcp_state ||
    (conduit as any)?.connection_state;
  const state = rawState
    ? String(rawState).toUpperCase() === "ESTABLISHED"
      ? "ESTABLISHED"
      : String(rawState)
    : "Unavailable";

  // 6. Bytes & Packets (observed conduit metrics only — never fabricate 1024 B / 10 pkts)
  const bytes =
    typeof conduit?.bytes === "number" && Number.isFinite(conduit.bytes)
      ? Math.max(0, conduit.bytes)
      : null;

  const packets =
    typeof conduit?.packets === "number" && Number.isFinite(conduit.packets)
      ? Math.max(0, conduit.packets)
      : null;

  // 7. RTT (observed only — never fabricate latency by endpoint class)
  let rttEstimate = "Unavailable";
  if ((conduit as any)?.rtt_ms != null) {
    rttEstimate = `${(conduit as any).rtt_ms} ms`;
  } else if ((conduit as any)?.rtt != null) {
    rttEstimate = `${(conduit as any).rtt} ms`;
  } else if ((conduit as any)?.rtt_estimate != null) {
    rttEstimate = `${(conduit as any).rtt_estimate} ms`;
  } else if ((conduit as any)?.rtt_estimate_nanos != null) {
    rttEstimate = `${((conduit as any).rtt_estimate_nanos / 1_000_000).toFixed(1)} ms`;
  } else if ((conduit as any)?.latency_ms != null) {
    rttEstimate = `${(conduit as any).latency_ms} ms`;
  }

  const direction = conduit?.direction
    ? formatDirection(conduit.direction, t).label
    : "Unavailable";
  const classification = conduit?.classification
    ? formatClassification(conduit.classification, t)
    : "Unavailable";

  return {
    flowId,
    protocol,
    sourceAddress,
    sourcePort,
    destinationAddress,
    destinationPort,
    sourceSocket,
    destinationSocket,
    fiveTuple,
    state,
    bytes,
    packets,
    rttEstimate,
    direction,
    classification,
    hasExactConduit: Boolean(conduit),
  };
}

export function formatClassification(
  c?: string,
  t?: (key: any, options?: any) => any
): string {
  if (!c) return t ? t("classifications.external_wan", "External WAN") : "External WAN";
  switch (c.toLowerCase().replace(/_/g, "")) {
    case "localsubnet":
    case "local":
      return t ? t("classifications.local_subnet", "Local Subnet") : "Local Subnet";
    case "gateway":
      return t ? t("classifications.gateway", "Gateway") : "Gateway";
    case "cdnedge":
      return t ? t("classifications.cdn_edge", "CDN Edge") : "CDN Edge";
    case "multicast":
      return t ? t("classifications.multicast", "Multicast") : "Multicast";
    case "externalwan":
    case "external":
    default:
      return t ? t("classifications.external_wan", "External WAN") : "External WAN";
  }
}

export function formatDirection(
  d?: string,
  t?: (key: any, options?: any) => any
): { label: string; icon: string; className: string } {
  const norm = (d || "").toLowerCase();
  if (norm === "inbound") {
    return {
      label: t ? t("directions.inbound", "Inbound") : "Inbound",
      icon: "↙",
      className: "np-apps-conduit-badge--inbound",
    };
  }
  if (norm === "local") {
    return {
      label: t ? t("directions.local", "Local") : "Local",
      icon: "↔",
      className: "np-apps-conduit-badge--local",
    };
  }
  return {
    label: t ? t("directions.outbound", "Outbound") : "Outbound",
    icon: "↗",
    className: "np-apps-conduit-badge--outbound",
  };
}

export function ProcessRow({
  group,
  isExpanded,
  onToggleExpand,
  onInspectFlow,
  inspectedFlowId,
  onCloseInspect,
}: ProcessRowProps) {
  const { t } = useTranslation(["apps", "common"]);

  const [localInspectedFlowId, setLocalInspectedFlowId] = useState<number | null>(null);
  const [showAllFlows, setShowAllFlows] = useState(false);
  const activeInspectedId = inspectedFlowId !== undefined ? inspectedFlowId : localInspectedFlowId;

  const visibleFlowIds = useMemo(() => {
    const all = group.flowIds || [];
    if (showAllFlows) return all;
    const base = all.slice(0, 24);
    if (
      activeInspectedId !== null &&
      activeInspectedId !== undefined &&
      all.includes(activeInspectedId) &&
      !base.includes(activeInspectedId)
    ) {
      return [...base, activeInspectedId];
    }
    return base;
  }, [group.flowIds, activeInspectedId, showAllFlows]);

  const handleInspectClick = (flowId: number) => {
    onInspectFlow(flowId);
    setLocalInspectedFlowId((prev) => (prev === flowId ? null : flowId));
  };

  const handleCloseInspect = () => {
    onCloseInspect?.();
    setLocalInspectedFlowId(null);
  };

  const confidenceBadge =
    group.confidence === "high"
      ? { label: t("confidence_labels.high"), glyph: "●", className: "np-apps-badge--high" }
      : group.confidence === "low"
      ? { label: t("confidence_labels.low"), glyph: "●", className: "np-apps-badge--low" }
      : { label: t("confidence_labels.unknown"), glyph: "○", className: "np-apps-badge--unknown" };

  const lineageRegionId = `flow-lineage-${group.key.replace(/\s+/g, "-")}`;

  const toggleButtonRef = useRef<HTMLButtonElement>(null);

  const handleRowClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) {
      return;
    }
    if (toggleButtonRef.current) {
      toggleButtonRef.current.click();
    } else {
      onToggleExpand(group.key);
    }
  };

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest("button")) {
      return;
    }
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.key === "Space") {
      e.preventDefault();
      if (toggleButtonRef.current) {
        toggleButtonRef.current.click();
      } else {
        onToggleExpand(group.key);
      }
    }
  };

  const hasLineage = Array.isArray(group.lineage) && group.lineage.length > 0;
  const hasFlowIds = Array.isArray(group.flowIds) && group.flowIds.length > 0;

  return (
    <>
      {/* Primary Collapsible Process Row */}
      <tr
        className="np-apps-row"
        data-expanded={isExpanded}
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={handleRowKeyDown}
        aria-expanded={isExpanded}
      >
        <td className="np-apps-td np-apps-td--name">
          <div className="np-apps-process-cell">
            <div className="np-apps-process-icon" aria-hidden="true">
              <Icon name="apps" style={{ width: "16px", height: "16px" }} />
            </div>
            <span className="np-apps-process-title">{group.processName}</span>
          </div>
        </td>
        <td className="np-apps-td">
          <span className="np-apps-pid-chip">
            {group.pid !== null ? t("pid_format", { pid: group.pid }) : "—"}
          </span>
        </td>
        <td className="np-apps-td">
          <span className="np-apps-flows-count">
            {t("flows_count", { count: group.flowsCount })}
          </span>
        </td>
        <td className="np-apps-td">
          <span
            className={`np-apps-badge ${confidenceBadge.className}`}
            aria-label={t("attribution_confidence_aria", { label: confidenceBadge.label })}
          >
            <span className="np-apps-badge__glyph" aria-hidden="true">
              {confidenceBadge.glyph}
            </span>
            <span>{confidenceBadge.label}</span>
          </span>
        </td>
        <td className="np-apps-td np-apps-td--right">
          <button
            ref={toggleButtonRef}
            type="button"
            className="np-apps-row__toggle"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(group.key);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.key === "Space") {
                e.preventDefault();
                e.stopPropagation();
                onToggleExpand(group.key);
              }
            }}
            aria-expanded={isExpanded}
            aria-controls={lineageRegionId}
            aria-label={t(isExpanded ? "collapse_process" : "expand_process", {
              process: group.processName,
            })}
          >
            <span>{isExpanded ? t("collapse") : t("expand")}</span>
            <span
              className="np-apps-row__chevron"
              data-expanded={isExpanded}
              aria-hidden="true"
            >
              <Icon name="chevronRight" style={{ width: "12px", height: "12px" }} />
            </span>
          </button>
        </td>
      </tr>

      {/* Expanded Child Flow Lineage Conduit Tray */}
      {isExpanded && (
        <tr id={lineageRegionId} className="np-apps-lineage-row">
          <td colSpan={5}>
            <div className="np-apps-lineage-tray" data-testid="expanded-lineage-tray">
              <div className="np-apps-lineage-tray__header">
                <Icon name="timeline" style={{ width: "14px", height: "14px", color: "var(--np-accent)" }} />
                <span>
                  {t("active_flow_lineage", { count: group.flowsCount })}
                </span>
              </div>

              {/* Communicating Endpoint Pairs (Socket Lineage Conduits) */}
              {hasLineage && (
                <div className="np-apps-conduits-section">
                  <div className="np-apps-lineage-tray__section-title">
                    <span>{t("communicating_endpoint_lineage", { count: group.lineage.length })}</span>
                  </div>
                  <div className="np-apps-conduits-list" data-testid="lineage-conduits-list">
                    {group.lineage.map((conduit, idx) => {
                      const dir = formatDirection(conduit.direction, t);
                      const classificationLabel = formatClassification(conduit.classification, t);
                      const safeBytes =
                        typeof conduit.bytes === "number" && !isNaN(conduit.bytes)
                          ? Math.max(0, conduit.bytes)
                          : 0;
                      const bandwidthText = humanBytes(safeBytes);
                      const destinationText = conduit.destination || "—";
                      const protocolText = conduit.protocol || "OTHER";

                      return (
                        <div
                          key={`conduit-${conduit.source || ""}-${conduit.destination || ""}-${protocolText}-${conduit.direction || ""}-${idx}`}
                          className="np-apps-conduit-card"
                          data-testid="lineage-conduit-card"
                        >
                          <div className="np-apps-conduit-card__endpoint">
                            <div className="np-apps-conduit-card__gem" aria-hidden="true" />
                            <div className="np-apps-conduit-card__info">
                              <span
                                className="np-apps-conduit-card__destination"
                                title={t("destination_title", { destination: destinationText })}
                              >
                                {destinationText}
                              </span>
                              {conduit.source && conduit.source !== conduit.destination && (
                                <span
                                  className="np-apps-conduit-card__source"
                                  title={t("source_title", { source: conduit.source })}
                                >
                                  {t("from_source", { source: conduit.source })}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="np-apps-conduit-card__badges">
                            {/* Protocol Badge */}
                            <span
                              className="np-apps-conduit-badge np-apps-conduit-badge--protocol"
                              aria-label={t("protocol_aria", { protocol: protocolText })}
                            >
                              {protocolText}
                            </span>

                            {/* Direction Badge */}
                            <span
                              className={`np-apps-conduit-badge np-apps-conduit-badge--direction ${dir.className}`}
                              aria-label={t("direction_aria", { direction: dir.label })}
                            >
                              <span className="np-apps-conduit-badge__glyph" aria-hidden="true">
                                {dir.icon}
                              </span>
                              <span>{dir.label}</span>
                            </span>

                            {/* Classification Badge */}
                            <span
                              className="np-apps-conduit-badge np-apps-conduit-badge--classification"
                              aria-label={t("classification_aria", { classification: classificationLabel })}
                            >
                              {classificationLabel}
                            </span>

                            {/* Bandwidth Indicator */}
                            <span
                              className="np-apps-conduit-card__bandwidth"
                              aria-label={t("bandwidth_aria", { bandwidth: bandwidthText })}
                              title={t("bandwidth_title", { bandwidth: bandwidthText, bytes: safeBytes })}
                            >
                              {bandwidthText}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Attributed Flow IDs Section */}
              {hasFlowIds && (
                <div
                  className="np-apps-flow-ids-section"
                  style={{ marginTop: hasLineage ? "10px" : "0" }}
                >
                  {hasLineage && (
                    <div className="np-apps-lineage-tray__section-title">
                      <span>{t("active_flow_ids", { count: group.flowIds.length })}</span>
                    </div>
                  )}
                  <div className="np-apps-lineage-tray__list">
                    {visibleFlowIds.map((flowId) => {
                      const isInspecting = activeInspectedId === flowId;
                      return (
                        <div key={`flow-${flowId}`} className="np-apps-flow-card-wrap">
                          <div className="np-apps-flow-card" data-expanded={isInspecting}>
                            <span className="np-apps-flow-card__id">
                              <span className="np-apps-flow-card__id-gem" aria-hidden="true" />
                              {t("flow_id_label", { flowId })}
                            </span>
                            <button
                              type="button"
                              className="np-apps-flow-card__inspect"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInspectClick(flowId);
                              }}
                              aria-expanded={isInspecting}
                              aria-controls={isInspecting ? `flow-inspection-plate-${flowId}` : undefined}
                              aria-label={t("inspect_flow_aria", { flowId })}
                            >
                              <Icon name={isInspecting ? "close" : "search"} style={{ width: "12px", height: "12px" }} />
                              <span>{isInspecting ? t("close") : t("inspect_flow")}</span>
                            </button>
                          </div>

                          {/* Inline Detailed Flow Inspection Plate */}
                          {isInspecting && (
                            <FlowInspectionPlate
                              flowId={flowId}
                              group={group}
                              onClose={handleCloseInspect}
                            />
                          )}
                        </div>
                      );
                    })}
                    {group.flowIds.length > visibleFlowIds.length && (
                      <div className="np-apps-flow-card">
                        <span className="np-apps-flow-card__id" style={{ opacity: 0.85, fontStyle: "italic" }}>
                          <span className="np-apps-flow-card__id-gem" aria-hidden="true" />
                          {t("more_active_flows", { count: group.flowIds.length - visibleFlowIds.length })}
                        </span>
                        <button
                          type="button"
                          className="np-apps-flow-card__inspect"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowAllFlows(true);
                          }}
                          aria-expanded={showAllFlows}
                        >
                          {t("show_all_flows", { count: group.flowIds.length })}
                        </button>
                      </div>
                    )}
                    {showAllFlows && group.flowIds.length > 24 && (
                      <div className="np-apps-flow-card">
                        <button
                          type="button"
                          className="np-apps-flow-card__inspect"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowAllFlows(false);
                          }}
                          aria-expanded={showAllFlows}
                        >
                          {t("show_fewer_flows")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Fallback when neither conduits nor individual flow IDs exist */}
              {!hasLineage && !hasFlowIds && (
                <div className="np-apps-flow-card">
                  <span className="np-apps-flow-card__id" style={{ fontStyle: "italic", opacity: 0.85 }}>
                    <span className="np-apps-flow-card__id-gem" aria-hidden="true" />
                    {t("active_flows_attributed", { count: group.flowsCount })}
                  </span>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

interface FlowInspectionPlateProps {
  flowId: number;
  group: GroupedProcess;
  onClose: () => void;
}

function FlowInspectionPlate({ flowId, group, onClose }: FlowInspectionPlateProps) {
  const { t } = useTranslation(["apps", "common"]);
  const [liveFlow, setLiveFlow] = useState<FlowDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    query({ kind: "getFlow", flow_id: flowId })
      .then((res) => {
        if (cancelled) return;
        if (res.kind === "flowDetail") {
          setLiveFlow(res.flow);
        }
      })
      .catch(() => {
        // Keep honest snapshot/Unavailable fallback when backend flow store is unreachable
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [flowId]);

  const fallback = useMemo(() => resolveFlowDetails(flowId, group, t), [flowId, group, t]);

  const sourceAddress = liveFlow ? liveFlow.srcIp : fallback.sourceAddress;
  const sourcePort = liveFlow ? liveFlow.srcPort : fallback.sourcePort;
  const destinationAddress = liveFlow ? liveFlow.dstIp : fallback.destinationAddress;
  const destinationPort = liveFlow ? liveFlow.dstPort : fallback.destinationPort;
  const sourceSocket = liveFlow ? formatSocketAddr(liveFlow.srcIp, liveFlow.srcPort) : fallback.sourceSocket;
  const destinationSocket = liveFlow ? formatSocketAddr(liveFlow.dstIp, liveFlow.dstPort) : fallback.destinationSocket;
  const protocol = liveFlow
    ? liveFlow.l7Proto && liveFlow.l7Proto !== "Unknown"
      ? `${liveFlow.l4Proto} / ${liveFlow.l7Proto}`
      : liveFlow.l4Proto
    : fallback.protocol;
  const state = liveFlow ? liveFlow.state : fallback.state;
  const fiveTuple = liveFlow
    ? `${sourceSocket} → ${destinationSocket} (${protocol})`
    : fallback.fiveTuple;
  const bytes = liveFlow ? liveFlow.bytes : fallback.bytes;
  const packets = liveFlow ? liveFlow.packets : fallback.packets;
  const rttEstimate = liveFlow
    ? liveFlow.rttMs != null && Number.isFinite(liveFlow.rttMs)
      ? `${liveFlow.rttMs.toFixed(1)} ms`
      : "Unavailable"
    : fallback.rttEstimate;

  return (
    <div
      id={`flow-inspection-plate-${flowId}`}
      className="np-apps-inspection-plate"
      role="region"
      aria-label={t("inspection_details_aria", { flowId })}
      data-testid="flow-inspection-plate"
    >
      <div className="np-apps-inspection-plate__header">
        <div className="np-apps-inspection-plate__title-wrap">
          <Icon name="search" style={{ width: "14px", height: "14px", color: "var(--np-accent)" }} />
          <span className="np-apps-inspection-plate__title">
            {t("inspection_plate_title", { flowId })}
          </span>
          <span className="np-apps-conduit-badge np-apps-conduit-badge--protocol">
            {protocol}
          </span>
          <span className="np-apps-badge np-apps-badge--high" data-testid="flow-state-badge">
            {state}
          </span>
          {loading && (
            <span className="np-apps-inspection-plate__label" aria-live="polite">
              …
            </span>
          )}
        </div>
        <button
          type="button"
          className="np-apps-inspection-plate__close"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label={t("close_flow_inspection")}
        >
          <Icon name="close" style={{ width: "12px", height: "12px" }} />
        </button>
      </div>

      {/* 5-Tuple Summary Ribbon */}
      <div className="np-apps-inspection-plate__tuple-ribbon" data-testid="flow-5tuple">
        <span className="np-apps-inspection-plate__label">{t("five_tuple_label")}</span>
        <code className="np-apps-inspection-plate__code">{fiveTuple}</code>
      </div>

      {/* Grid of Socket Addresses and Metrics */}
      <div className="np-apps-inspection-plate__grid">
        {/* Source Socket Address */}
        <div className="np-apps-inspection-plate__card">
          <div className="np-apps-inspection-plate__field-label">{t("source_socket_address")}</div>
          <div className="np-apps-inspection-plate__socket-addr" data-testid="flow-source-socket">
            {sourceSocket}
          </div>
          <div className="np-apps-inspection-plate__subfields">
            <span>{t("address_label")} <strong>{sourceAddress}</strong></span>
            <span>{t("port_label")} <strong>{sourcePort ?? "—"}</strong></span>
          </div>
        </div>

        {/* Destination Socket Address */}
        <div className="np-apps-inspection-plate__card">
          <div className="np-apps-inspection-plate__field-label">{t("destination_socket_address")}</div>
          <div className="np-apps-inspection-plate__socket-addr" data-testid="flow-destination-socket">
            {destinationSocket}
          </div>
          <div className="np-apps-inspection-plate__subfields">
            <span>{t("address_label")} <strong>{destinationAddress}</strong></span>
            <span>{t("port_label")} <strong>{destinationPort ?? "—"}</strong></span>
            {liveFlow && liveFlow.dstHostnames.length > 0 && (
              <span data-testid="flow-hostnames">
                {liveFlow.dstHostnames.join(", ")}
              </span>
            )}
          </div>
        </div>

        {/* Connection State & Classification */}
        <div className="np-apps-inspection-plate__card">
          <div className="np-apps-inspection-plate__field-label">{t("state_classification")}</div>
          <div className="np-apps-inspection-plate__value" data-testid="flow-state">
            {state}
          </div>
          <div className="np-apps-inspection-plate__subfields">
            <span>{t("protocol_label")} <strong>{protocol}</strong></span>
            <span>{t("direction_label")} <strong>{fallback.direction}</strong></span>
            <span>{t("classification_label")} <strong>{fallback.classification}</strong></span>
            {liveFlow && (
              <>
                <span data-testid="flow-retransmits">
                  Retransmits: <strong>{liveFlow.retransmits}</strong>
                </span>
                <span data-testid="flow-loss-indicators">
                  Loss: <strong>{liveFlow.lossIndicators}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Flow Metrics: Bytes, Packets, RTT */}
        <div className="np-apps-inspection-plate__card">
          <div className="np-apps-inspection-plate__field-label">{t("flow_metrics")}</div>
          <div className="np-apps-inspection-plate__metrics-row">
            <div className="np-apps-inspection-plate__metric">
              <span className="np-apps-inspection-plate__metric-label">{t("metric_bytes")}</span>
              <span className="np-apps-inspection-plate__metric-value" data-testid="flow-bytes">
                {bytes !== null
                  ? `${humanBytes(bytes)} (${bytes.toLocaleString()} B)`
                  : "Unavailable"}
              </span>
            </div>
            <div className="np-apps-inspection-plate__metric">
              <span className="np-apps-inspection-plate__metric-label">{t("metric_packets")}</span>
              <span className="np-apps-inspection-plate__metric-value" data-testid="flow-packets">
                {packets !== null
                  ? packets.toLocaleString()
                  : "Unavailable"}
              </span>
            </div>
            <div className="np-apps-inspection-plate__metric">
              <span className="np-apps-inspection-plate__metric-label">{t("metric_rtt")}</span>
              <span className="np-apps-inspection-plate__metric-value" data-testid="flow-rtt">
                {rttEstimate}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

