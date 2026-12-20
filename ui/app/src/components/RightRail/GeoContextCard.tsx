import { memo } from "react";
import type { SelectedEntity } from "@netpulse/viz";
import { EndpointEntityCard } from "./geo/EndpointEntityCard";
import { UnresolvedGroupCard } from "./geo/UnresolvedGroupCard";
import {
  AggregateEntityCard,
  AsnEntityCard,
  OtherResolvedCard,
  LocalNetworkGroupCard,
} from "./geo/GroupAggregateCards";

export interface GeoContextCardProps {
  entity: SelectedEntity | null;
  onClearSelection?: () => void;
  onSelectEntity?: (entity: SelectedEntity | null) => void;
}

export const GeoContextCard = memo(function GeoContextCard({
  entity,
  onClearSelection,
  onSelectEntity,
}: GeoContextCardProps) {
  if (!entity) return null;

  switch (entity.kind) {
    case "endpoint":
      return (
        <EndpointEntityCard
          entity={entity}
          onClearSelection={onClearSelection}
          onSelectEntity={onSelectEntity}
        />
      );
    case "countryAggregate":
    case "cluster":
    case "cityAggregate":
      return <AggregateEntityCard entity={entity} onClearSelection={onClearSelection} />;
    case "unresolvedGroup":
      return (
        <UnresolvedGroupCard
          entity={entity}
          onClearSelection={onClearSelection}
          onSelectEntity={onSelectEntity}
        />
      );
    case "otherResolvedAggregate":
      return (
        <OtherResolvedCard
          entity={entity}
          onClearSelection={onClearSelection}
          onSelectEntity={onSelectEntity}
        />
      );
    case "localNetworkGroup":
      return (
        <LocalNetworkGroupCard
          entity={entity}
          onClearSelection={onClearSelection}
          onSelectEntity={onSelectEntity}
        />
      );
    case "asn":
      return (
        <AsnEntityCard
          entity={entity}
          onClearSelection={onClearSelection}
          onSelectEntity={onSelectEntity}
        />
      );
    default:
      return null;
  }
});
