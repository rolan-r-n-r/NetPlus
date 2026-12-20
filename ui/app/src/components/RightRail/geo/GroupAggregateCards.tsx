import { useState, useMemo } from "react";
import { type SelectedEntity, type EnrichedHost, humanBytes } from "@netpulse/viz";
import { GeoCardShell, TombstoneBanner, GeoMemberEndpointList } from "./shared";

interface AggregateEntityCardProps {
  entity:
    | Extract<SelectedEntity, { kind: "countryAggregate" }>
    | Extract<SelectedEntity, { kind: "cluster" }>
    | Extract<SelectedEntity, { kind: "cityAggregate" }>;
  onClearSelection?: () => void;
}

export function AggregateEntityCard({ entity, onClearSelection }: AggregateEntityCardProps) {
  const isTombstone = Boolean(entity.tombstone?.isInactive);
  const totalBytes = entity.node?.totalBytes ?? entity.tombstone?.lastObservedBytes ?? 0;
  const totalFlows = entity.node?.totalFlows ?? entity.tombstone?.lastObservedFlows ?? 0;
  const endpointCount = entity.node?.memberCount ?? entity.memberCount ?? entity.memberHosts.length;
  const isSampled = entity.memberHosts.length < endpointCount;

  const meta =
    entity.kind === "countryAggregate"
      ? {
          ariaLabel: "Country Aggregate Summary",
          badgeText: "Country Aggregate",
          title: `${entity.countryName} (${entity.countryCode})`,
          memberLabel: "MEMBER ENDPOINTS",
        }
      : entity.kind === "cluster"
      ? {
          ariaLabel: "Spatial Cluster Summary",
          badgeText: "Spatial Cluster",
          title: entity.label,
          memberLabel: "CLUSTER ENDPOINTS",
        }
      : {
          ariaLabel: "City Cluster Summary",
          badgeText: "City Aggregate",
          title: `${entity.cityName}${entity.countryCode ? ` (${entity.countryCode})` : ""}`,
          memberLabel: "CITY ENDPOINTS",
        };

  return (
    <GeoCardShell
      ariaLabel={meta.ariaLabel}
      badgeText={meta.badgeText}
      badgeVariant={isTombstone ? "warning" : "accent"}
      title={`${meta.title}${isTombstone ? " (Inactive)" : ""}`}
      onClearSelection={onClearSelection}
    >
      {isTombstone && entity.tombstone && <TombstoneBanner tombstone={entity.tombstone} />}

      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>Endpoints</span>
          <span className="np-rail-list__val">{endpointCount} hosts</span>
        </li>
        <li>
          <span>Total Volume</span>
          <span className="np-rail-list__val">{humanBytes(totalBytes)}</span>
        </li>
        <li>
          <span>Total Flows</span>
          <span className="np-rail-list__val">{totalFlows}</span>
        </li>
        {entity.node && (
          <li>
            <span>Autonomous Systems</span>
            <span className="np-rail-list__val">
              {entity.node.asns.length > 0
                ? entity.node.asns.map((a: number) => `AS${a}`).join(", ")
                : "None"}
            </span>
          </li>
        )}
      </ul>

      {entity.memberHosts.length > 0 && (
        <div className="np-geo-card__section">
          <div className="np-geo-card__section-head">
            <span className="np-geo-card__section-label">
              {isSampled
                ? `SAMPLE ENDPOINTS (${entity.memberHosts.length} OF ${endpointCount}):`
                : `${meta.memberLabel} (${entity.memberHosts.length}):`}
            </span>
            {isSampled && (
              <span className="np-geo-card__section-note">
                Showing a sample of {entity.memberHosts.length} endpoints
              </span>
            )}
          </div>
          {isSampled && (
            <p className="np-geo-card__sample-copy">
              Displaying a representative sample of {entity.memberHosts.length} out of{" "}
              {endpointCount} total endpoints.
            </p>
          )}
          <div className="np-geo-card__chips">
            {entity.memberHosts.map((m: EnrichedHost) => (
              <span key={m.ip} className="np-pill np-geo-card__chip">
                {m.hostnames[0]?.name || m.ip} • {humanBytes(m.bytes)}
              </span>
            ))}
          </div>
        </div>
      )}
    </GeoCardShell>
  );
}

export function AsnEntityCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: {
  entity: Extract<SelectedEntity, { kind: "asn" }>;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}) {
  const isTombstone = Boolean(entity.tombstone?.isInactive);
  const totalBytes =
    entity.tombstone?.lastObservedBytes ?? entity.memberHosts.reduce((s, h) => s + h.bytes, 0);
  const totalFlows =
    entity.tombstone?.lastObservedFlows ?? entity.memberHosts.reduce((s, h) => s + h.flows, 0);

  return (
    <GeoCardShell
      ariaLabel="Autonomous System (ASN) Summary"
      badgeText="Autonomous System (ASN)"
      badgeVariant={isTombstone ? "warning" : "accent"}
      title={`AS${entity.asn} (${entity.asOrg})${isTombstone ? " (Inactive)" : ""}`}
      onClearSelection={onClearSelection}
    >
      {isTombstone && entity.tombstone && <TombstoneBanner tombstone={entity.tombstone} />}
      <p className="np-geo-card__desc">
        Traffic routed through Autonomous System AS{entity.asn} ({entity.asOrg}).
      </p>
      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>Active Endpoints</span>
          <span className="np-rail-list__val">{entity.memberHosts.length} hosts</span>
        </li>
        <li>
          <span>Total Volume</span>
          <span className="np-rail-list__val">{humanBytes(totalBytes)}</span>
        </li>
        <li>
          <span>Total Flows</span>
          <span className="np-rail-list__val">{totalFlows}</span>
        </li>
      </ul>
      {entity.memberHosts.length > 0 && (
        <div className="np-geo-card__section">
          <span className="np-geo-card__section-label">
            ROUTED ENDPOINTS ({entity.memberHosts.length}):
          </span>
          <GeoMemberEndpointList hosts={entity.memberHosts} onSelectEntity={onSelectEntity} />
        </div>
      )}
    </GeoCardShell>
  );
}

export function OtherResolvedCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: {
  entity: Extract<SelectedEntity, { kind: "otherResolvedAggregate" }>;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const totalBytes =
    entity.node?.totalBytes ?? entity.memberHosts.reduce((s, h) => s + h.bytes, 0);
  const totalFlows =
    entity.node?.totalFlows ?? entity.memberHosts.reduce((s, h) => s + h.flows, 0);
  const asns =
    entity.node?.asns ??
    Array.from(
      new Set(
        entity.memberHosts
          .map((h) => (h.asn.status === "resolved" ? h.asn.asn : null))
          .filter((a): a is number => a !== null)
      )
    );

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const sortedMembers = useMemo(() => {
    const filtered = !normalizedSearch
      ? entity.memberHosts
      : entity.memberHosts.filter(
          (m) =>
            m.ip.toLowerCase().includes(normalizedSearch) ||
            m.hostnames.some((h) => h.name.toLowerCase().includes(normalizedSearch)) ||
            (m.geo.status === "resolved" &&
              (m.geo.city?.toLowerCase().includes(normalizedSearch) ||
                m.geo.country?.toLowerCase().includes(normalizedSearch) ||
                m.geo.countryCode?.toLowerCase().includes(normalizedSearch))) ||
            (m.asn.status === "resolved" && m.asn.asOrg.toLowerCase().includes(normalizedSearch))
        );
    return [...filtered].sort((a, b) => b.bytes - a.bytes || a.ip.localeCompare(b.ip));
  }, [entity.memberHosts, normalizedSearch]);

  const totalMemberCount =
    entity.node?.memberCount ?? entity.memberCount ?? entity.memberHosts.length;
  const isSampled = entity.memberHosts.length < totalMemberCount;

  return (
    <GeoCardShell
      ariaLabel="Other Resolved Traffic Summary"
      badgeText="Aggregate Traffic"
      title={entity.title}
      onClearSelection={onClearSelection}
    >
      <p className="np-geo-card__desc">
        Resolved destinations aggregated to respect the rendering budget while preserving 100% of
        telemetry volume.
      </p>
      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>Aggregated Endpoints</span>
          <span className="np-rail-list__val">{totalMemberCount} hosts</span>
        </li>
        <li>
          <span>Total Volume</span>
          <span className="np-rail-list__val">{humanBytes(totalBytes)}</span>
        </li>
        <li>
          <span>Total Flows</span>
          <span className="np-rail-list__val">{totalFlows}</span>
        </li>
        <li>
          <span>Autonomous Systems</span>
          <span className="np-rail-list__val">
            {asns.length > 0 ? `${asns.length} ASNs` : "None"}
          </span>
        </li>
      </ul>
      <div className="np-geo-card__section">
        <div className="np-geo-card__section-head">
          <span className="np-geo-card__section-label">
            {isSampled
              ? `SAMPLE ENDPOINTS (${sortedMembers.length} OF ${totalMemberCount}):`
              : `MEMBER ENDPOINTS (${sortedMembers.length}${sortedMembers.length !== entity.memberHosts.length ? ` of ${entity.memberHosts.length}` : ""}):`}
          </span>
          {isSampled ? (
            <span className="np-geo-card__section-note">
              Showing a sample of {sortedMembers.length} endpoints
            </span>
          ) : sortedMembers.length > 100 ? (
            <span className="np-geo-card__section-note">Showing top 100</span>
          ) : null}
        </div>
        {isSampled && (
          <p className="np-geo-card__sample-copy">
            Displaying a representative sample of {entity.memberHosts.length} out of{" "}
            {totalMemberCount} total endpoints.
          </p>
        )}
        <input
          type="search"
          className="np-input np-geo-card__search"
          placeholder="Filter by IP, host, or ASN..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Filter aggregate member endpoints"
        />
        <GeoMemberEndpointList
          hosts={sortedMembers.slice(0, 100)}
          onSelectEntity={onSelectEntity}
          emptyText={`No endpoints matching "${searchTerm}"`}
        />
      </div>
    </GeoCardShell>
  );
}

export function LocalNetworkGroupCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: {
  entity: Extract<SelectedEntity, { kind: "localNetworkGroup" }>;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const totalBytes = entity.memberHosts.reduce((s, h) => s + h.bytes, 0);
  const totalFlows = entity.memberHosts.reduce((s, h) => s + h.flows, 0);
  const normalizedSearch = searchTerm.trim().toLowerCase();

  const sortedMembers = useMemo(() => {
    const filtered = !normalizedSearch
      ? entity.memberHosts
      : entity.memberHosts.filter(
          (m) =>
            m.ip.toLowerCase().includes(normalizedSearch) ||
            m.hostnames.some((h) => h.name.toLowerCase().includes(normalizedSearch)) ||
            m.classification.categoryLabel.toLowerCase().includes(normalizedSearch)
        );
    return [...filtered].sort((a, b) => b.bytes - a.bytes || a.ip.localeCompare(b.ip));
  }, [entity.memberHosts, normalizedSearch]);

  return (
    <GeoCardShell
      ariaLabel="Local Network Group Summary"
      badgeText={entity.category === "lan" ? "Local Network (LAN)" : "Shared / Special"}
      title={entity.title}
      onClearSelection={onClearSelection}
    >
      <p className="np-geo-card__desc">
        {entity.category === "lan"
          ? "Private, link-local, loopback, and multicast traffic contained within the local broadcast domain."
          : "CGNAT (RFC 6598), documentation, benchmarking, or special-use address space."}
      </p>
      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>Active Endpoints</span>
          <span className="np-rail-list__val">{entity.memberHosts.length} hosts</span>
        </li>
        <li>
          <span>Total Volume</span>
          <span className="np-rail-list__val">{humanBytes(totalBytes)}</span>
        </li>
        <li>
          <span>Total Flows</span>
          <span className="np-rail-list__val">{totalFlows}</span>
        </li>
      </ul>
      <div className="np-geo-card__section">
        <div className="np-geo-card__section-head">
          <span className="np-geo-card__section-label">
            LOCAL ENDPOINTS ({sortedMembers.length}
            {sortedMembers.length !== entity.memberHosts.length
              ? ` of ${entity.memberHosts.length}`
              : ""}
            ):
          </span>
        </div>
        <input
          type="search"
          className="np-input np-geo-card__search"
          placeholder="Filter by IP, host, or type..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Filter local member endpoints"
        />
        <GeoMemberEndpointList
          hosts={sortedMembers}
          onSelectEntity={onSelectEntity}
          showCategorySubtitle
          emptyText={`No endpoints matching "${searchTerm}"`}
        />
      </div>
    </GeoCardShell>
  );
}
