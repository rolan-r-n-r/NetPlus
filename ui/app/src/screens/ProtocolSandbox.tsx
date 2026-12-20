import { useTranslation } from "react-i18next";
import { Notice, Skeleton, Badge } from "@netpulse/components";
import { ProvenanceBadge } from "../components/ProvenanceBadge";
import { useSandboxController } from "../hooks/useSandboxController";
import { LayerBuilder } from "./Sandbox/LayerBuilder";
import { HexViewer } from "./Sandbox/HexViewer";
import { RfcDiagnostics } from "./Sandbox/RfcDiagnostics";
import { EmptySandboxState } from "./Sandbox/EmptySandboxState";

export function ProtocolSandboxScreen() {
  const { t } = useTranslation(["sandbox", "common"]);
  const {
    layers,
    selectedLayerToAdd,
    setSelectedLayerToAdd,
    inspection,
    isBuilding,
    notice,
    setNotice,
    toast,
    announcement,
    actions,
  } = useSandboxController();

  return (
    <section className="np-sandbox" aria-labelledby="protocol-sandbox-title">
      {/* Screen Reader Live Region */}
      <div className="np-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.25rem" }}>
        <h1 id="protocol-sandbox-title" style={{ margin: 0, fontSize: "var(--np-fs-xl)", color: "var(--np-text)" }}>{t("title")}</h1>
        <ProvenanceBadge kind="stub" label="Static Mock Inspector" />
      </div>
      <p className="np-sandbox__desc" style={{ color: "var(--np-text-dim)", marginBottom: "1.25rem" }}>
        {t("desc")}
      </p>

      {notice && <Notice message={notice} level="error" onDismiss={() => setNotice(null)} />}

      {/* Layer Stack Builder Controls */}
      <LayerBuilder
        layers={layers}
        selectedLayerToAdd={selectedLayerToAdd}
        onSelectLayerToAdd={setSelectedLayerToAdd}
        onAddLayer={actions.addLayer}
        onRemoveLayer={actions.removeLayer}
        onMoveLayer={actions.moveLayer}
        onLoadPreset={actions.loadPreset}
        onInspect={() => void actions.inspectPacket()}
        onReset={actions.resetStack}
        isBuilding={isBuilding}
      />

      {/* Main Inspection Grid */}
      {isBuilding ? (
        <div role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className="np-sandbox__card">
            <Skeleton height="160px" />
          </div>
          <div className="np-sandbox__card">
            <Skeleton height="120px" />
          </div>
        </div>
      ) : inspection ? (
        <div className="np-sandbox__inspection-results">
          {inspection.layers && inspection.layers.length > 0 && (
            <div className="np-sandbox__card" aria-label="Decoded layers" style={{ marginBottom: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "var(--np-fs-xs)", fontWeight: 600, color: "var(--np-text-dim)" }}>
                  Decoded Stack:
                </span>
                {inspection.layers.map((layer, idx) => (
                  <Badge key={`${layer}-${idx}`} variant="tone" tone="accent">
                    {layer}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Wireshark Hex Dump Viewer */}
          <HexViewer
            rawHex={inspection.rawHex}
            onCopyHex={actions.copyHex}
            onCopyJson={actions.copyJson}
            toast={toast}
          />

          {/* RFC Diagnostic Field Validation */}
          <RfcDiagnostics diagnostics={inspection.diagnostics} />
        </div>
      ) : (
        <EmptySandboxState onLoadPreset={actions.loadPreset} isBuilding={isBuilding} />
      )}
    </section>
  );
}
