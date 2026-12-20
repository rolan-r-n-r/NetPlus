import { useState, useMemo } from "react";
import { type SelectedEntity, type EnrichedHost, makeHostEntityId, humanBytes } from "@netpulse/viz";
import { useOptionalSidebar } from "../RightRailContext";
import { GeoCardShell } from "./shared";

interface UnresolvedGroupCardProps {
  entity: Extract<SelectedEntity, { kind: "unresolvedGroup" }>;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}

type PrecisionFilter = "ALL" | "COUNTRY" | "NETWORK" | "UNKNOWN";

export function UnresolvedGroupCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: UnresolvedGroupCardProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [precisionFilter, setPrecisionFilter] = useState<PrecisionFilter>("ALL");
  const sidebar = useOptionalSidebar();

  const totalHosts = entity.memberHosts.length;
  const totalBytes = useMemo(
    () => entity.memberHosts.reduce((sum, h) => sum + h.bytes, 0),
    [entity.memberHosts]
  );

  const isCountry = (h: EnrichedHost) =>
    h.geo.precision === "country" || h.geographicPrecision === "country";
  const isNetwork = (h: EnrichedHost) =>
    h.geo.precision === "network" ||
    (h.geographicPrecision === "unknown" &&
      Boolean(h.identityPrecision && h.identityPrecision !== "unknown"));
  const isUnknown = (h: EnrichedHost) =>
    (h.geo.precision === "unknown" || h.geographicPrecision === "unknown") &&
    (!h.identityPrecision || h.identityPrecision === "unknown");

  const countryCount = useMemo(
    () => entity.memberHosts.filter(isCountry).length,
    [entity.memberHosts]
  );
  const networkCount = useMemo(
    () => entity.memberHosts.filter(isNetwork).length,
    [entity.memberHosts]
  );
  const unknownCount = useMemo(
    () => entity.memberHosts.filter(isUnknown).length,
    [entity.memberHosts]
  );
  const ipv6DeferredCount = useMemo(
    () =>
      entity.memberHosts.filter(
        (h) => h.geo.limitation === "ipv6_database_unavailable" || h.geo.reason === "ipv6_deferred"
      ).length,
    [entity.memberHosts]
  );

  const filteredHosts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entity.memberHosts.filter((h) => {
      if (precisionFilter === "COUNTRY" && !isCountry(h)) return false;
      if (precisionFilter === "NETWORK" && !isNetwork(h)) return false;
      if (precisionFilter === "UNKNOWN" && !isUnknown(h)) return false;
      if (!q) return true;
      return (
        h.ip.toLowerCase().includes(q) ||
        h.hostnames.some((hn) => hn.name.toLowerCase().includes(q)) ||
        (h.asn.status === "resolved" &&
          (String(h.asn.asn).includes(q) || h.asn.asOrg.toLowerCase().includes(q))) ||
        Boolean(
          h.geo.countryCode?.toLowerCase().includes(q) ||
            (h.geo as any).country?.toLowerCase().includes(q) ||
            h.geography?.country?.toLowerCase().includes(q)
        ) ||
        (h.resolutionReason || h.geo.explanation || "").toLowerCase().includes(q)
      );
    });
  }, [entity.memberHosts, precisionFilter, searchTerm]);

  return (
    <GeoCardShell
      ariaLabel="Unresolved Public Destinations"
      badgeText="Geographic Visibility Gap"
      badgeVariant="neutral"
      title={entity.title}
      onClearSelection={onClearSelection}
    >
      <p className="np-geo-card__desc">
        Observed public destinations without coordinate matches in the local offline GeoIP database.
        Physical locations are omitted to maintain accuracy.
      </p>

      <div className="np-geo-card__stats-grid">
        <div className="np-geo-card__stat-tile">
          <div className="np-geo-card__stat-label">GROUP PHYSICAL COORDS</div>
          <div className="np-geo-card__stat-val np-geo-card__stat-val--dim">
            0 / {totalHosts} (0%)
          </div>
        </div>
        <div className="np-geo-card__stat-tile">
          <div className="np-geo-card__stat-label">TOTAL TRAFFIC</div>
          <div className="np-geo-card__stat-val">{humanBytes(totalBytes)}</div>
        </div>
        <div className="np-geo-card__stat-tile">
          <div className="np-geo-card__stat-label">COUNTRY IDENTITY</div>
          <div className="np-geo-card__stat-val np-geo-card__stat-val--accent">
            {countryCount} / {totalHosts}
          </div>
        </div>
        <div className="np-geo-card__stat-tile">
          <div className="np-geo-card__stat-label">NETWORK IDENTITY</div>
          <div className="np-geo-card__stat-val np-geo-card__stat-val--warning">
            {networkCount} / {totalHosts}
          </div>
        </div>
      </div>

      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>Unresolved Endpoints</span>
          <span className="np-rail-list__val">{totalHosts} hosts</span>
        </li>
        <li>
          <span>Completely Unknown</span>
          <span className="np-rail-list__val np-geo-card__val--mute">{unknownCount} hosts</span>
        </li>
        {ipv6DeferredCount > 0 && (
          <li>
            <span>IPv6 Deferred</span>
            <span className="np-rail-list__val">{ipv6DeferredCount} hosts</span>
          </li>
        )}
        <li>
          <span>Total Volume</span>
          <span className="np-rail-list__val">{humanBytes(totalBytes)}</span>
        </li>
      </ul>

      <div className="np-geo-card__controls">
        <input
          type="text"
          className="np-input np-geo-card__search"
          placeholder="Filter unresolved hosts..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Filter unresolved hosts"
        />
        <div className="np-geo-card__pills">
          {(["ALL", "COUNTRY", "NETWORK", "UNKNOWN"] as const).map((p) => {
            const count =
              p === "ALL"
                ? totalHosts
                : p === "COUNTRY"
                ? countryCount
                : p === "NETWORK"
                ? networkCount
                : unknownCount;
            const active = precisionFilter === p;
            return (
              <button
                key={p}
                type="button"
                className={`np-pill np-geo-card__pill-btn${active ? " np-pill--active np-geo-card__pill-btn--active" : ""}`}
                onClick={() => setPrecisionFilter(p)}
              >
                {p} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="np-geo-card__section">
        <div className="np-geo-card__member-list np-geo-card__member-list--tall">
          {filteredHosts.length === 0 ? (
            <div className="np-geo-card__empty">No endpoints matching filter</div>
          ) : (
            filteredHosts.map((m) => {
              const isDeferred =
                m.geo.limitation === "ipv6_database_unavailable" || m.geo.reason === "ipv6_deferred";
              const tagClass =
                m.geographicPrecision === "country" || m.geo.precision === "country"
                  ? "np-geo-card__precision-tag--country"
                  : (m.identityPrecision && m.identityPrecision !== "unknown") ||
                    m.geo.precision === "network"
                  ? "np-geo-card__precision-tag--network"
                  : "";
              const tagLabel =
                m.geographicPrecision === "country" || m.geo.precision === "country"
                  ? "COUNTRY"
                  : m.identityPrecision && m.identityPrecision !== "unknown"
                  ? m.identityPrecision.toUpperCase()
                  : m.geo.precision.toUpperCase();

              return (
                <button
                  key={m.ip}
                  type="button"
                  className={`np-geo-context-card__endpoint-item np-geo-card__unresolved-row${onSelectEntity ? " np-geo-card__unresolved-row--clickable" : ""}`}
                  onClick={() => {
                    const sel: SelectedEntity = {
                      kind: "endpoint",
                      entityId: makeHostEntityId(m.ip),
                      ip: m.ip,
                      host: m,
                    };
                    onSelectEntity?.(sel);
                    sidebar?.setSelectedEntity(sel);
                  }}
                >
                  <div className="np-geo-card__unresolved-top">
                    <span className="np-geo-card__unresolved-title">
                      {m.hostnames[0]?.name || m.ip}
                    </span>
                    <span
                      className={`np-geo-card__unresolved-bytes${isDeferred ? " np-geo-card__unresolved-bytes--dim" : ""}`}
                    >
                      {humanBytes(m.bytes)}
                    </span>
                  </div>
                  {m.hostnames[0]?.name && (
                    <div className="np-geo-card__member-sub">
                      {m.ip} • {m.flows} flows
                    </div>
                  )}
                  <div className="np-geo-card__unresolved-tags">
                    <span className={`np-geo-card__precision-tag ${tagClass}`}>{tagLabel}</span>
                    {m.asn.status === "resolved" && (
                      <span className="np-geo-card__member-sub">
                        AS{m.asn.asn} ({m.asn.asOrg})
                      </span>
                    )}
                    {m.geo.countryCode && (
                      <span className="np-geo-card__section-note">{m.geo.countryCode}</span>
                    )}
                  </div>
                  <div className="np-geo-card__explanation">{m.geo.explanation}</div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </GeoCardShell>
  );
}
