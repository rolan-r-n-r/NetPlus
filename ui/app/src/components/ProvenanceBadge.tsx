import { memo } from "react";
import { Badge, type BadgeTone } from "@netpulse/components";

export type ProvenanceKind =
  | "live"
  | "derived"
  | "cached"
  | "stale"
  | "estimated"
  | "mock"
  | "stub"
  | "unavailable";

const META: Record<ProvenanceKind, { label: string; glyph: string; tone: BadgeTone }> = {
  live: { label: "Live Observed", glyph: "●", tone: "good" },
  derived: { label: "Derived", glyph: "◈", tone: "accent" },
  cached: { label: "Cached", glyph: "◎", tone: "info" },
  stale: { label: "Stale", glyph: "◐", tone: "notable" },
  estimated: { label: "Estimated", glyph: "≈", tone: "notable" },
  mock: { label: "Mock Data", glyph: "◇", tone: "finding" },
  stub: { label: "Stub Preview", glyph: "◇", tone: "notable" },
  unavailable: { label: "Unavailable", glyph: "○", tone: "neutral" },
};

export interface ProvenanceBadgeProps {
  kind: ProvenanceKind;
  label?: string;
  title?: string;
  className?: string;
}

export const ProvenanceBadge = memo(function ProvenanceBadge({
  kind,
  label,
  title,
  className,
}: ProvenanceBadgeProps) {
  const info = META[kind];
  return (
    <Badge
      variant="tone"
      tone={info.tone}
      title={title ?? info.label}
      className={className}
    >
      <span aria-hidden="true">{info.glyph}</span>
      <span>{label ?? info.label}</span>
    </Badge>
  );
});

ProvenanceBadge.displayName = "ProvenanceBadge";
