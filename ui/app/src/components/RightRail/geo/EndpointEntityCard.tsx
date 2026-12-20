import {
  type SelectedEntity,
  type CloudRegionResolution,
  type ObservedPoPResolution,
  makeAsnEntityId,
  humanBytes,
} from "@netpulse/viz";
import { EvidenceChips } from "@netpulse/components";
import { useOptionalEvidenceNavigation } from "../../../context/EvidenceNavigationContext";
import { ProvenanceBadge } from "../../ProvenanceBadge";
import { GeoCardShell, TombstoneBanner } from "./shared";

interface EndpointEntityCardProps {
  entity: Extract<SelectedEntity, { kind: "endpoint" }>;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}

export function EndpointEntityCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: EndpointEntityCardProps) {
  const navContext = useOptionalEvidenceNavigation();
  const navigateToEvidence = navContext?.navigateToEvidence ?? (() => {});
  const h = entity.host;
  const isTombstone = Boolean(entity.tombstone?.isInactive || !h);
  const geoSource = h?.geo.status === "resolved" ? h.geo.provenance?.source : undefined;
  const isStubGeo = Boolean(geoSource && /stub|dev/i.test(geoSource));

  return (
    <GeoCardShell
      ariaLabel="Selected Host Telemetry"
      badgeText={isTombstone ? "Inactive Endpoint" : h?.classification.categoryLabel || "Endpoint"}
      badgeVariant={isTombstone ? "warning" : "accent"}
      title={`${h?.hostnames[0]?.name || entity.ip}${isTombstone ? " (Inactive)" : ""}`}
      onClearSelection={onClearSelection}
    >
      {isTombstone && entity.tombstone && <TombstoneBanner tombstone={entity.tombstone} />}

      <ul className="np-rail-list np-geo-card__list">
        <li>
          <span>IP Address</span>
          <span className="np-rail-list__val">{h?.ip || entity.ip}</span>
        </li>
        {h && (
          <li>
            <span>Classification</span>
            <span className="np-rail-list__val">{h.classification.category}</span>
          </li>
        )}

        {h?.geo.status === "resolved" && (
          <>
            <li>
              <span>Location</span>
              <span className="np-rail-list__val">
                {h.geo.resolutionLevel === "cloud_region"
                  ? `${(h.geo as CloudRegionResolution).regionName || "Cloud Region"} (${(h.geo as CloudRegionResolution).cloudRegion})`
                  : h.geo.resolutionLevel === "observed_pop"
                  ? `${(h.geo as ObservedPoPResolution).popName || h.geo.city} [${(h.geo as ObservedPoPResolution).popCode || "POP"}]`
                  : h.geo.city
                  ? `${h.geo.city}, ${h.geo.countryCode}`
                  : h.geo.country}
              </span>
            </li>
            {h.geo.latitude !== undefined && h.geo.longitude !== undefined && (
              <li>
                <span>Coordinates</span>
                <span className="np-rail-list__val">
                  {h.geo.latitude.toFixed(2)}°, {h.geo.longitude.toFixed(2)}°
                  {h.geography?.coordinates?.scope ? ` (${h.geography.coordinates.scope} scope)` : ""}
                </span>
              </li>
            )}
            <li>
              <span>Geographic Precision</span>
              <span className="np-rail-list__val np-geo-card__val--accent-strong">
                {h.geo.precisionDescription}
              </span>
            </li>
            {h.identityPrecision && (
              <li>
                <span>Identity Precision</span>
                <span className="np-rail-list__val np-geo-card__val--accent">
                  {h.identityPrecision.toUpperCase()}
                </span>
              </li>
            )}
            {h.infrastructure?.type && (
              <li>
                <span>Infrastructure</span>
                <span className="np-rail-list__val np-geo-card__val--dim">
                  {h.infrastructure.type.toUpperCase()}
                  {h.infrastructure.provider ? ` (${h.infrastructure.provider})` : ""}
                </span>
              </li>
            )}
            {h.geo.resolutionLevel === "cloud_region" && (
              <li>
                <span>Cloud Anchor</span>
                <span className="np-rail-list__val np-geo-card__val--accent">
                  {(h.geo as CloudRegionResolution).provider} ({(h.geo as CloudRegionResolution).cloudRegion})
                </span>
              </li>
            )}
            {h.geo.resolutionLevel === "observed_pop" && (
              <li>
                <span>Observed PoP</span>
                <span className="np-rail-list__val np-geo-card__val--accent">
                  {(h.geo as ObservedPoPResolution).popCode} - {(h.geo as ObservedPoPResolution).popName}
                </span>
              </li>
            )}
            {h.geo.provenance && (
              <li>
                <span>Provenance</span>
                <span className="np-rail-list__val np-geo-card__val--dim">
                  {isStubGeo ? <ProvenanceBadge kind="stub" label="Stub GeoDB" /> : h.geo.provenance.source}
                </span>
              </li>
            )}
            {h.geo.distribution === "anycast" && h.geo.resolutionLevel !== "observed_pop" && (
              <li>
                <span>Routing Type</span>
                <span className="np-rail-list__val np-geo-card__val--accent">
                  Anycast PoP ({h.anycast.provider || h.geo.organization || "Distributed"})
                </span>
              </li>
            )}
          </>
        )}

        {h?.geo.status === "unresolved" && (
          <>
            {h.geo.country && (
              <li>
                <span>Location</span>
                <span className="np-rail-list__val">
                  {h.geo.country} ({h.geo.countryCode})
                </span>
              </li>
            )}
            <li>
              <span>Geographic Precision</span>
              <span className="np-rail-list__val np-geo-card__val--warning">
                {h.geographicPrecision?.toUpperCase() || h.geo.precision.toUpperCase()}
              </span>
            </li>
            {h.identityPrecision && (
              <li>
                <span>Identity Precision</span>
                <span className="np-rail-list__val np-geo-card__val--accent">
                  {h.identityPrecision.toUpperCase()}
                </span>
              </li>
            )}
            {h.infrastructure?.type && (
              <li>
                <span>Infrastructure</span>
                <span className="np-rail-list__val np-geo-card__val--dim">
                  {h.infrastructure.type.toUpperCase()}
                  {h.infrastructure.provider ? ` (${h.infrastructure.provider})` : ""}
                </span>
              </li>
            )}
            <li>
              <span>Resolution Status</span>
              <span className="np-rail-list__val np-geo-card__val--mute">
                {h.resolutionReason ||
                  h.geo.explanation ||
                  (h.geo.reason === "ipv6_deferred"
                    ? "Unresolved (IPv6 GeoIP deferred)"
                    : `Unresolved (${h.geo.reason})`)}
              </span>
            </li>
          </>
        )}

        {h?.asn?.status === "resolved" && (
          <>
            <li>
              <span>ASN</span>
              <span className="np-rail-list__val">
                {onSelectEntity ? (
                  <button
                    type="button"
                    className="np-geo-card__link"
                    onClick={() =>
                      onSelectEntity({
                        kind: "asn",
                        asn: h.asn.status === "resolved" ? h.asn.asn : 0,
                        asOrg: h.asn.status === "resolved" ? h.asn.asOrg : "",
                        entityId: makeAsnEntityId(h.asn.status === "resolved" ? h.asn.asn : 0),
                        memberHosts: [h],
                      })
                    }
                    title={`Inspect Autonomous System AS${h.asn.asn}`}
                  >
                    AS{h.asn.asn}
                  </button>
                ) : (
                  `AS${h.asn.asn}`
                )}
              </span>
            </li>
            <li>
              <span>Organization</span>
              <span className="np-rail-list__val">{h.asn.asOrg}</span>
            </li>
          </>
        )}

        {h && (
          <>
            <li>
              <span>Total Volume</span>
              <span className="np-rail-list__val">{humanBytes(h.bytes)}</span>
            </li>
            <li>
              <span>Flows</span>
              <span className="np-rail-list__val">{h.flows}</span>
            </li>
            <li>
              <span>Telemetry State</span>
              <span className="np-rail-list__val">{h.freshness.toUpperCase()}</span>
            </li>
          </>
        )}
      </ul>

      {h?.evidence && h.evidence.length > 0 && (
        <div className="np-geo-card__section">
          <span className="np-geo-card__section-label">ASSOCIATED EVIDENCE:</span>
          <EvidenceChips
            evidence={h.evidence}
            onNavigate={(ref) => navigateToEvidence(ref, "feed")}
          />
        </div>
      )}
    </GeoCardShell>
  );
}
