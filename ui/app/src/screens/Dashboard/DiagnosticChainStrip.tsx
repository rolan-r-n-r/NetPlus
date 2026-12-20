import { memo } from "react";
import type {
  DiagnosticChain as DiagnosticChainData,
  DiagnosticChainStageKind,
  DiagnosticStageNode,
  EvidenceRef,
  StageProbeResult,
} from "@netpulse/contract";
import { DiagnosticChain } from "../../components/DiagnosticChain";

interface DiagnosticChainStripProps {
  chain?: DiagnosticChainData | null;
  onSelectStage?: (stage: DiagnosticStageNode) => void;
  onNavigateToEvidence?: (ref: EvidenceRef) => void;
  onRunProbe?: (
    stageKind: DiagnosticChainStageKind,
    target?: string | null
  ) => Promise<StageProbeResult | null> | void;
  probeResult?: StageProbeResult | null;
}

export const DiagnosticChainStrip = memo(function DiagnosticChainStrip({
  chain,
  onSelectStage,
  onNavigateToEvidence,
  onRunProbe,
  probeResult,
}: DiagnosticChainStripProps) {
  return (
    <DiagnosticChain
      variant="strip"
      chain={chain}
      onSelectStage={onSelectStage}
      onNavigateToEvidence={onNavigateToEvidence}
      onRunProbe={onRunProbe}
      probeResult={probeResult}
    />
  );
});
