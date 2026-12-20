import React from "react";
import type {
  DiagnosticChain as DiagnosticChainData,
  DiagnosticChainStageKind,
  EvidenceRef,
  StageProbeResult,
} from "@netpulse/contract";
import { DiagnosticChain } from "../../components/DiagnosticChain";

interface DiagnosticChainCardProps {
  chain?: DiagnosticChainData;
  onSelectEvidence?: (evidence: EvidenceRef) => void;
  onRunProbe?: (stageKind: string, target?: string) => void;
  probeState?: {
    running: boolean;
    result: StageProbeResult | null;
  };
}

export const DiagnosticChainCard: React.FC<DiagnosticChainCardProps> = ({
  chain,
  onSelectEvidence,
  onRunProbe,
  probeState,
}) => {
  return (
    <DiagnosticChain
      variant="card"
      chain={chain}
      onNavigateToEvidence={onSelectEvidence}
      onRunProbe={
        onRunProbe
          ? (stageKind: DiagnosticChainStageKind, target?: string | null) =>
              onRunProbe(stageKind, target ?? undefined)
          : undefined
      }
      probeState={probeState}
    />
  );
};
