import type { ReactNode } from "react";
import { humanBytes, type EnrichedHost, type SelectedEntity, makeHostEntityId } from "@netpulse/viz";
import { Icon } from "../../../icons";
import { useOptionalSidebar } from "../RightRailContext";

export interface GeoCardShellProps {
  ariaLabel: string;
  badgeText: string;
  badgeVariant?: "accent" | "warning" | "neutral";
  title: string;
  onClearSelection?: () => void;
  children: ReactNode;
}

export function GeoCardShell({
  ariaLabel,
  badgeText,
  badgeVariant = "accent",
  title,
  onClearSelection,
  children,
}: GeoCardShellProps) {
  return (
    <section className="np-rail-card np-geo-context-card" aria-label={ariaLabel}>
      <div className="np-screen-context__header np-geo-card__header">
        <div>
          <span className={`np-badge np-badge--${badgeVariant}`}>{badgeText}</span>
          <h2 className="np-rail-card__title np-geo-card__title">{title}</h2>
        </div>
        {onClearSelection && (
          <button
            type="button"
            className="np-iconbtn"
            onClick={onClearSelection}
            aria-label="Clear selection"
            title="Clear selection"
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export interface TombstoneInfo {
  isInactive?: boolean;
  lastObservedBytes: number;
  lastObservedFlows: number;
}

export function TombstoneBanner({ tombstone }: { tombstone: TombstoneInfo }) {
  return (
    <div className="np-geo-card__tombstone">
      <div className="np-geo-card__tombstone-head">
        <Icon name="alertTriangle" className="np-geo-card__tombstone-icon" />
        <span>No longer active in live window</span>
      </div>
      <p className="np-geo-card__tombstone-body">
        Historical snapshot retained. Observed {humanBytes(tombstone.lastObservedBytes)} across{" "}
        {tombstone.lastObservedFlows} flows before becoming inactive.
      </p>
    </div>
  );
}

export interface GeoMemberEndpointListProps {
  hosts: EnrichedHost[];
  onSelectEntity?: (entity: SelectedEntity | null) => void;
  showCategorySubtitle?: boolean;
  strongName?: boolean;
  emptyText?: string;
}

export function GeoMemberEndpointList({
  hosts,
  onSelectEntity,
  showCategorySubtitle = false,
  strongName = false,
  emptyText,
}: GeoMemberEndpointListProps) {
  const sidebar = useOptionalSidebar();

  const handleSelect = (m: EnrichedHost) => {
    const selected: SelectedEntity = {
      kind: "endpoint",
      entityId: makeHostEntityId(m.ip),
      ip: m.ip,
      host: m,
    };
    onSelectEntity?.(selected);
    sidebar?.setSelectedEntity(selected);
  };

  if (hosts.length === 0 && emptyText) {
    return <div className="np-geo-card__empty">{emptyText}</div>;
  }

  return (
    <div className="np-geo-card__member-list">
      {hosts.map((m) => (
        <button
          key={m.ip}
          type="button"
          className="np-geo-context-card__endpoint-item"
          onClick={() => handleSelect(m)}
          title={
            showCategorySubtitle
              ? `Inspect ${m.ip} (${m.classification.categoryLabel})`
              : `Select ${m.ip}`
          }
        >
          {showCategorySubtitle ? (
            <div className="np-geo-card__member-meta">
              <span className="np-geo-card__member-name--strong">
                {m.hostnames[0]?.name || m.ip}
              </span>
              <span className="np-geo-card__member-sub">{m.classification.categoryLabel}</span>
            </div>
          ) : (
            <span className={strongName ? "np-geo-card__member-name--strong" : "np-geo-card__member-name"}>
              {m.hostnames[0]?.name || m.ip}
            </span>
          )}
          <span className="np-geo-card__member-bytes">{humanBytes(m.bytes)}</span>
        </button>
      ))}
    </div>
  );
}
