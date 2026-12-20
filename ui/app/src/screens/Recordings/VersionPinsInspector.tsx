import { useTranslation } from "react-i18next";
import type { RecordingSummary } from "@netpulse/contract";
import { Icon } from "../../icons";

export interface VersionPinsInspectorProps {
  versionPins: RecordingSummary["version_pins"];
}

export function VersionPinsInspector({ versionPins }: VersionPinsInspectorProps) {
  const { t } = useTranslation(["recordings"]);

  return (
    <details className="np-recording__pins">
      <summary style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", cursor: "pointer" }}>
        <Icon name="pin" style={{ width: "13px", height: "13px" }} />
        <span>{t("card.version_pins")}</span>
      </summary>
      <div className="np-recording__pins-grid">
        <div><strong>{t("card.pin_engine")}:</strong> <code>{versionPins.engine}</code></div>
        <div><strong>{t("card.pin_decoder")}:</strong> <code>{versionPins.decode}</code></div>
        <div><strong>{t("card.pin_intel")}:</strong> <code>{versionPins.intel}</code></div>
        <div><strong>{t("card.pin_ai")}:</strong> <code>{versionPins.ai}</code></div>
        <div><strong>{t("card.pin_content")}:</strong> <code>{versionPins.content}</code></div>
      </div>
    </details>
  );
}

