import React, { memo, useMemo, useState } from "react";
import { humanBytes } from "../utils";

export interface TopologyNode {
  id: string;
  label: string;
  sublabel?: string;
  status: "healthy" | "warning" | "critical";
  x: number;
  y: number;
  icon?: string;
  bytes?: number;
  flowCount?: number;
  role?: "source" | "destination";
}

export interface TopologyEdge {
  source: string;
  target: string;
  bandwidth?: string;
  animated?: boolean;
  bytes?: number;
  protocol?: string;
  direction?: string;
  flowCount?: number;
}

export interface TopologyGraphProps {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  selectedNodeId?: string | null;
  onSelectNode?: (id: string) => void;
  width?: number;
  height?: number;
  maxVisibleSources?: number;
  maxVisibleDestinations?: number;
}

interface PositionedNode extends TopologyNode {
  px: number;
  py: number;
  totalBytes: number;
  column: "source" | "destination";
}

/** Smart truncation keeping both recognizable prefix and suffix for hostnames/IPv6. */
function formatNodeLabel(label: string, maxLen = 19): string {
  if (!label) return "";
  if (label.length <= maxLen) return label;

  if (label.includes(":")) {
    const parts = label.split(":").filter(Boolean);
    if (parts.length >= 3) {
      const start = `${parts[0]}:${parts[1]}`;
      const tail = parts[parts.length - 1] ?? "";
      return `${start}…${tail}`;
    }
  }

  // Keep domain/host tail distinguishable (e.g. "e8652.dscr…net" or "pki-goog.l…com")
  const head = Math.max(8, maxLen - 6);
  return `${label.slice(0, head)}…${label.slice(-4)}`;
}

function classificationColor(sublabel: string | undefined, status: TopologyNode["status"]): string {
  if (status === "critical") return "var(--np-finding)";
  if (status === "warning") return "var(--np-notable)";
  switch (sublabel) {
    case "CDN_EDGE":
      return "var(--np-viz-2)";
    case "EXTERNAL_WAN":
      return "var(--np-viz-3)";
    case "MULTICAST":
      return "var(--np-viz-5)";
    case "LOCAL":
    case "LOCAL_SUBNET":
    case "SRC":
    default:
      return "var(--np-viz-1)";
  }
}

function shortSublabel(sublabel?: string): string {
  switch (sublabel) {
    case "EXTERNAL_WAN":
      return "WAN";
    case "CDN_EDGE":
      return "CDN";
    case "LOCAL_SUBNET":
      return "LOCAL";
    case "MULTICAST":
      return "MCAST";
    default:
      return sublabel ?? "";
  }
}

function columnYPositions(count: number, top: number, bottom: number, nodeH: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [(top + bottom) / 2];
  const minCenter = top + nodeH / 2;
  const maxCenter = bottom - nodeH / 2;
  const span = Math.max(0, maxCenter - minCenter);
  const idealStep = Math.min(span / (count - 1), nodeH + 14);
  const usedSpan = idealStep * (count - 1);
  const startY = minCenter + (span - usedSpan) / 2;
  return Array.from({ length: count }, (_, i) => startY + i * idealStep);
}

/**
 * Weighted Left→Right Flow-Lineage diagram.
 * Automatically ranks nodes by traffic volume, separates sources from destinations
 * with zero overlap, scales ribbon width by byte volume, and highlights connected
 * paths on hover/focus.
 */
export const TopologyGraph = memo(function TopologyGraph({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  width = 560,
  height = 240,
  maxVisibleSources = 3,
  maxVisibleDestinations = 6,
}: TopologyGraphProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeKey, setHoveredEdgeKey] = useState<string | null>(null);

  const layout = useMemo(() => {
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const volumeByNode = new Map<string, number>();
    const outCount = new Map<string, number>();
    const inCount = new Map<string, number>();

    for (const n of nodes) {
      volumeByNode.set(n.id, typeof n.bytes === "number" && !Number.isNaN(n.bytes) ? n.bytes : 0);
      outCount.set(n.id, 0);
      inCount.set(n.id, 0);
    }

    const validEdges = edges.filter((e) => nodeById.has(e.source) && nodeById.has(e.target));
    const edgeVolumeByNode = new Map<string, number>();
    for (const e of validEdges) {
      outCount.set(e.source, (outCount.get(e.source) ?? 0) + 1);
      inCount.set(e.target, (inCount.get(e.target) ?? 0) + 1);
      const b = typeof e.bytes === "number" && !Number.isNaN(e.bytes) ? Math.max(0, e.bytes) : 0;
      edgeVolumeByNode.set(e.source, (edgeVolumeByNode.get(e.source) ?? 0) + b);
      edgeVolumeByNode.set(e.target, (edgeVolumeByNode.get(e.target) ?? 0) + b);
    }

    const scoreOf = (n: TopologyNode) => {
      const direct = volumeByNode.get(n.id) ?? 0;
      const fromEdges = edgeVolumeByNode.get(n.id) ?? 0;
      return Math.max(direct, fromEdges);
    };

    const rawSources: TopologyNode[] = [];
    const rawDestinations: TopologyNode[] = [];

    for (const n of nodes) {
      const isSource =
        n.role === "source" ||
        (n.role !== "destination" &&
          (n.sublabel === "SRC" ||
            n.sublabel === "LOCAL" ||
            ((outCount.get(n.id) ?? 0) > 0 && (inCount.get(n.id) ?? 0) === 0)));
      if (isSource) rawSources.push(n);
      else rawDestinations.push(n);
    }

    // Fallback: if every node landed on one side, split cleanly so graph remains bipartite
    if (rawSources.length === 0 && rawDestinations.length > 1) {
      rawSources.push(rawDestinations.shift()!);
    } else if (rawDestinations.length === 0 && rawSources.length > 1) {
      const sorted = [...rawSources].sort((a, b) => scoreOf(b) - scoreOf(a));
      rawSources.length = 0;
      rawSources.push(sorted[0]!);
      rawDestinations.push(...sorted.slice(1));
    }

    rawSources.sort((a, b) => scoreOf(b) - scoreOf(a) || a.label.localeCompare(b.label));
    rawDestinations.sort((a, b) => scoreOf(b) - scoreOf(a) || a.label.localeCompare(b.label));

    const pickWithSelected = (list: TopologyNode[], limit: number): TopologyNode[] => {
      const top = list.slice(0, limit);
      if (
        selectedNodeId &&
        !top.some((n) => n.id === selectedNodeId) &&
        list.some((n) => n.id === selectedNodeId)
      ) {
        const chosen = list.find((n) => n.id === selectedNodeId)!;
        if (top.length >= limit && top.length > 0) {
          top[top.length - 1] = chosen;
        } else {
          top.push(chosen);
        }
      }
      return top;
    };

    const visibleSources = pickWithSelected(rawSources, maxVisibleSources);
    const visibleDestinations = pickWithSelected(rawDestinations, maxVisibleDestinations);

    const nodeW = 192;
    const nodeH = 34;
    const colPadX = 14;
    const headerY = 18;
    const topY = 26;
    const bottomY = Math.max(topY + nodeH, height - 10);

    const leftX = colPadX + nodeW / 2;
    const rightX = width - colPadX - nodeW / 2;

    const srcYs = columnYPositions(visibleSources.length, topY, bottomY, nodeH);
    const dstYs = columnYPositions(visibleDestinations.length, topY, bottomY, nodeH);

    const positioned: PositionedNode[] = [];
    const posMap = new Map<string, PositionedNode>();

    visibleSources.forEach((n, idx) => {
      const pn: PositionedNode = {
        ...n,
        px: visibleDestinations.length === 0 ? width / 2 : leftX,
        py: srcYs[idx] ?? (topY + bottomY) / 2,
        totalBytes: scoreOf(n),
        column: "source",
      };
      positioned.push(pn);
      posMap.set(n.id, pn);
    });

    visibleDestinations.forEach((n, idx) => {
      const pn: PositionedNode = {
        ...n,
        px: visibleSources.length === 0 ? width / 2 : rightX,
        py: dstYs[idx] ?? (topY + bottomY) / 2,
        totalBytes: scoreOf(n),
        column: "destination",
      };
      positioned.push(pn);
      posMap.set(n.id, pn);
    });

    const visibleEdges = validEdges
      .filter((e) => posMap.has(e.source) && posMap.has(e.target))
      .map((e, idx) => ({
        edge: e,
        key: `${e.source}->${e.target}-${idx}`,
        src: posMap.get(e.source)!,
        tgt: posMap.get(e.target)!,
        bytes: typeof e.bytes === "number" && !Number.isNaN(e.bytes) ? Math.max(0, e.bytes) : 0,
      }));

    const maxBytes = visibleEdges.reduce((max, e) => (e.bytes > max ? e.bytes : max), 0);

    // Ensure SVG viewBox expands gracefully if many destination rows are present
    const maxColCount = Math.max(visibleSources.length, visibleDestinations.length);
    const minNeededHeight = topY + maxColCount * (nodeH + 8) + 8;
    const effectiveHeight = Math.max(height, minNeededHeight);

    return {
      positioned,
      posMap,
      visibleEdges,
      maxBytes,
      nodeW,
      nodeH,
      headerY,
      leftX,
      rightX,
      effectiveHeight,
      hasSources: visibleSources.length > 0,
      hasDestinations: visibleDestinations.length > 0,
      hiddenCount: Math.max(0, nodes.length - positioned.length),
    };
  }, [nodes, edges, selectedNodeId, width, height, maxVisibleSources, maxVisibleDestinations]);

  const activeEdge = hoveredEdgeKey
    ? layout.visibleEdges.find((e) => e.key === hoveredEdgeKey) ?? null
    : null;

  const focusNodeId = hoveredNodeId ?? selectedNodeId ?? null;

  const connectedToFocus = useMemo(() => {
    const ids = new Set<string>();
    if (activeEdge) {
      ids.add(activeEdge.edge.source);
      ids.add(activeEdge.edge.target);
      return ids;
    }
    if (!focusNodeId) return null;
    ids.add(focusNodeId);
    for (const ve of layout.visibleEdges) {
      if (ve.edge.source === focusNodeId) ids.add(ve.edge.target);
      if (ve.edge.target === focusNodeId) ids.add(ve.edge.source);
    }
    return ids;
  }, [focusNodeId, activeEdge, layout.visibleEdges]);

  const halfW = layout.nodeW / 2;
  const halfH = layout.nodeH / 2;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", width: "100%" }}>
      <div
        style={{ position: "relative", width: "100%", height: Math.max(height, layout.effectiveHeight) }}
        onMouseLeave={() => {
          setHoveredNodeId(null);
          setHoveredEdgeKey(null);
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${layout.effectiveHeight}`}
          style={{ width: "100%", height: "100%", display: "block" }}
          role="img"
          aria-label="Network applications lineage topology graph"
        >
          {/* Quiet column headers for immediate directional comprehension */}
          {layout.hasSources && layout.hasDestinations && (
            <g aria-hidden="true">
              <text
                x={layout.leftX - halfW + 4}
                y={layout.headerY - 4}
                fill="var(--np-text-mute)"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--np-font-mono)"
                letterSpacing="0.06em"
              >
                SOURCES
              </text>
              <text
                x={layout.rightX + halfW - 4}
                y={layout.headerY - 4}
                fill="var(--np-text-mute)"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--np-font-mono)"
                letterSpacing="0.06em"
                textAnchor="end"
              >
                TOP DESTINATIONS
              </text>
            </g>
          )}

          {/* Weighted Flow Ribbons */}
          {layout.visibleEdges.map((ve) => {
            const { src, tgt, key, edge, bytes } = ve;
            const goingRight = src.px <= tgt.px;
            const startX = src.px === tgt.px ? src.px : goingRight ? src.px + halfW : src.px - halfW;
            const endX = src.px === tgt.px ? tgt.px : goingRight ? tgt.px - halfW : tgt.px + halfW;
            const startY = src.py;
            const endY = tgt.py;
            const dx = Math.abs(endX - startX);
            const ctrlOffset = Math.max(42, dx * 0.48);
            const c1x = goingRight ? startX + ctrlOffset : startX - ctrlOffset;
            const c2x = goingRight ? endX - ctrlOffset : endX + ctrlOffset;
            const pathD = `M ${startX.toFixed(1)},${startY.toFixed(1)} C ${c1x.toFixed(1)},${startY.toFixed(1)} ${c2x.toFixed(1)},${endY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;

            const ratio = layout.maxBytes > 0 && bytes > 0 ? Math.sqrt(bytes / layout.maxBytes) : 0.35;
            const strokeW = 1.4 + ratio * 4.6;
            const color = classificationColor(tgt.sublabel, tgt.status);

            const isEdgeHovered = hoveredEdgeKey === key;
            const isHighlighted =
              isEdgeHovered ||
              (focusNodeId !== null && (edge.source === focusNodeId || edge.target === focusNodeId));
            const isDimmed = (connectedToFocus !== null && !isHighlighted) && !isEdgeHovered;

            return (
              <g
                key={key}
                style={{ cursor: "pointer", transition: "opacity var(--np-t-fast)" }}
                opacity={isDimmed ? 0.14 : 1}
                onMouseEnter={() => setHoveredEdgeKey(key)}
                onMouseLeave={() => setHoveredEdgeKey((prev) => (prev === key ? null : prev))}
                onClick={() => onSelectNode?.(tgt.id)}
              >
                <title>
                  {`${src.label} → ${tgt.label}${edge.protocol ? ` · ${edge.protocol}` : ""}${
                    bytes > 0 ? ` · ${humanBytes(bytes)}` : edge.bandwidth ? ` · ${edge.bandwidth}` : ""
                  }`}
                </title>
                {/* Invisible generous hit target */}
                <path d={pathD} fill="none" stroke="transparent" strokeWidth={Math.max(10, strokeW + 6)} />
                {/* Soft volume ribbon */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeW + 2.5}
                  strokeOpacity={isHighlighted ? 0.28 : 0.14}
                  strokeLinecap="round"
                />
                {/* Primary weighted flow stroke */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={Math.max(1.25, strokeW * 0.58)}
                  strokeOpacity={isHighlighted ? 0.98 : 0.72}
                  strokeLinecap="round"
                  className={isHighlighted && edge.animated !== false ? "np-flow-line" : undefined}
                />
              </g>
            );
          })}

          {/* Crisp Non-Overlapping Endpoint Cards */}
          {layout.positioned.map((n) => {
            const isSelected = selectedNodeId === n.id;
            const isHovered = hoveredNodeId === n.id;
            const isDimmed = connectedToFocus !== null && !connectedToFocus.has(n.id);
            const accent = classificationColor(n.sublabel, n.status);
            const displayLabel = formatNodeLabel(n.label, 24);
            const volumeText = n.totalBytes > 0 ? humanBytes(n.totalBytes) : "";
            const badgeText = shortSublabel(n.sublabel);

            return (
              <g
                key={n.id}
                transform={`translate(${n.px}, ${n.py})`}
                opacity={isDimmed ? 0.28 : 1}
                onClick={() => onSelectNode?.(n.id)}
                onMouseEnter={() => setHoveredNodeId(n.id)}
                onMouseLeave={() => setHoveredNodeId((prev) => (prev === n.id ? null : prev))}
                onFocus={() => setHoveredNodeId(n.id)}
                onBlur={() => setHoveredNodeId((prev) => (prev === n.id ? null : prev))}
                onKeyDown={(evt) => {
                  if (evt.key === "Enter" || evt.key === " ") {
                    evt.preventDefault();
                    onSelectNode?.(n.id);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`Node ${n.label}, status ${n.status}`}
                style={{ cursor: "pointer", transition: "opacity var(--np-t-fast)" }}
              >
                <title>
                  {`${n.label}${n.sublabel ? ` (${n.sublabel})` : ""}${
                    volumeText ? ` · ${volumeText}` : ""
                  }`}
                </title>
                {/* Node surface */}
                <rect
                  x={-halfW}
                  y={-halfH}
                  width={layout.nodeW}
                  height={layout.nodeH}
                  rx={8}
                  fill={isSelected || isHovered ? "var(--np-surface-3)" : "var(--np-surface-2)"}
                  stroke={isSelected ? accent : isHovered ? "var(--np-border-strong)" : "var(--np-border)"}
                  strokeWidth={isSelected ? 1.75 : 1}
                />
                {/* Left classification accent bar */}
                <rect
                  x={-halfW}
                  y={-halfH + 4}
                  width={3}
                  height={layout.nodeH - 8}
                  rx={1.5}
                  fill={accent}
                />
                {/* Endpoint label */}
                <text
                  x={-halfW + 10}
                  y={badgeText ? -2 : 4}
                  fill="var(--np-text)"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--np-font-mono)"
                >
                  {displayLabel}
                </text>
                {/* Classification sublabel */}
                {badgeText && (
                  <text
                    x={-halfW + 10}
                    y={11}
                    fill="var(--np-text-mute)"
                    fontSize="11"
                    fontFamily="var(--np-font)"
                  >
                    {badgeText}
                  </text>
                )}
                {/* Right-aligned volume readout on bottom row for roomy top label */}
                {volumeText && (
                  <text
                    x={halfW - 8}
                    y={badgeText ? 11 : 4}
                    fill={accent}
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="var(--np-font-mono)"
                    textAnchor="end"
                  >
                    {volumeText}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Edge Hover Tooltip */}
        {activeEdge && (
          <div
            role="tooltip"
            style={{
              position: "absolute",
              left: "50%",
              bottom: 4,
              transform: "translateX(-50%)",
              background: "var(--np-surface-overlay)",
              border: "1px solid var(--np-border-strong)",
              borderRadius: "var(--np-radius-sm)",
              padding: "4px 10px",
              fontSize: "11px",
              fontFamily: "var(--np-font-mono)",
              color: "var(--np-text)",
              boxShadow: "var(--np-elev-2)",
              pointerEvents: "none",
              whiteSpace: "nowrap",
              zIndex: "var(--np-z-popover, 60)" as unknown as number,
            }}
          >
            <span>{formatNodeLabel(activeEdge.src.label, 18)}</span>
            <span style={{ color: "var(--np-text-mute)", margin: "0 6px" }}>→</span>
            <span>{formatNodeLabel(activeEdge.tgt.label, 18)}</span>
            {activeEdge.edge.protocol && (
              <span style={{ color: "var(--np-accent-strong)", marginLeft: 8 }}>
                {activeEdge.edge.protocol}
              </span>
            )}
            {activeEdge.bytes > 0 && (
              <span style={{ color: "var(--np-text-dim)", marginLeft: 8 }}>
                {humanBytes(activeEdge.bytes)}
              </span>
            )}
          </div>
        )}
      </div>

      {layout.hiddenCount > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "11px",
            color: "var(--np-text-mute)",
            paddingInline: "2px",
          }}
        >
          <span>
            Showing top {layout.positioned.length} of {nodes.length} endpoints by volume
          </span>
          <span style={{ fontFamily: "var(--np-font-mono)" }}>+{layout.hiddenCount} in list view</span>
        </div>
      )}
    </div>
  );
});
