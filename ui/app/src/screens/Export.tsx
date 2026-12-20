import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, CopyButton, Modal, Notice, Skeleton } from "@netpulse/components";
import { Icon } from "../icons";
import { useExportController } from "../hooks/useExportController";
import { ExportFormatSelector } from "./Export/ExportFormatSelector";
import { PayloadLevelSelector } from "./Export/PayloadLevelSelector";
import { ZeroEgressBadge } from "../components/ZeroEgressBadge";
import { ExportPreviewCard } from "./Export/ExportPreviewCard";

export function Export() {
  const { t } = useTranslation(["export", "common"]);
  const [confirmFullPayload, setConfirmFullPayload] = useState(false);
  const {
    format,
    setFormat,
    level,
    setLevel,
    preview,
    status,
    busy,
    notice,
    noticeLevel,
    setNotice,
    startExport,
    openArtifact,
    artifact,
    opening,
    announcement,
  } = useExportController();

  return (
    <section className="np-export" aria-label={t("title")}>
      {/* Screen Reader Live Region */}
      <div className="np-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="np-export__header">
        <h1 className="np-export__title" style={{ fontSize: "var(--np-fs-xl)", margin: 0 }}>{t("title")}</h1>
        <p className="np-export__desc">{t("desc")}</p>
      </header>

      {notice && <Notice message={notice} level={noticeLevel} onDismiss={() => setNotice(null)} />}

      <ZeroEgressBadge
        title={t("zero_egress_badge")}
        description={t("zero_egress_notice")}
        variant="detailed"
      />

      <div className="np-export__grid">
        <div className="np-export__config-col">
          <ExportFormatSelector selectedFormat={format} onFormatChange={setFormat} disabled={busy} />
          <PayloadLevelSelector selectedLevel={level} onLevelChange={setLevel} disabled={busy} />
        </div>
        <div className="np-export__preview-col">
          {status === "loading-preview" && !preview ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }} aria-busy="true">
              <Skeleton height={140} width="100%" />
            </div>
          ) : preview ? (
            <ExportPreviewCard preview={preview} />
          ) : null}
        </div>
      </div>

      {artifact && (
        <div className="np-export__artifact" role="group" aria-label="Written export file">
          <p className="np-export__artifact-path" title={artifact.path}>
            <strong>{artifact.format.toUpperCase()}</strong> · <code>{artifact.path}</code>
          </p>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
            <CopyButton value={artifact.path} label={t("common:actions.copy_path", { defaultValue: "Copy Path" })} />
            <Button
              variant="secondary"
              disabled={opening}
              busy={opening}
              onClick={() => void openArtifact()}
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
            >
              {opening ? t("opening", "Opening…") : t("open_file", "Open File")}
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={confirmFullPayload}
        onClose={() => setConfirmFullPayload(false)}
        title={t("confirm_full_payload.title", { defaultValue: "Export full packet payloads?" })}
        footer={
          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <Button variant="standard" onClick={() => setConfirmFullPayload(false)}>
              {t("common:actions.cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmFullPayload(false);
                void startExport();
              }}
            >
              {t("start_export")}
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0, color: "var(--np-text-dim)" }}>
          {t("confirm_full_payload.body", {
            defaultValue:
              "This export includes unredacted payload bytes. Only share it with trusted recipients.",
          })}
        </p>
      </Modal>

      <div className="np-export__actions">
        <Button
          variant="primary"
          disabled={busy || (preview !== null && preview.flows === 0)}
          busy={busy}
          title={
            preview !== null && preview.flows === 0
              ? t("preview.no_flows_to_export", {
                  defaultValue: "No captured flows available to export.",
                })
              : undefined
          }
          onClick={() => {
            if (level === "full_payload") {
              setConfirmFullPayload(true);
            } else {
              void startExport();
            }
          }}
          style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
        >
          <Icon name="download" style={{ width: "15px", height: "15px" }} />
          {busy ? t("exporting") : t("start_export")}
        </Button>
      </div>
    </section>
  );

}
