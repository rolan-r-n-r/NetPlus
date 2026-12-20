import { useTranslation } from "react-i18next";
import { Icon } from "../../icons";
import { useEvidenceNavigation } from "../../context/EvidenceNavigationContext";

export interface EvidenceListProps {
  evidence: readonly string[];
}

function parseEvidenceRef(item: string): { kind: "session" | "flow" | "packet"; id: number } | null {
  const match = item.match(/\b(session|flow|packet)\s*#?(\d+)\b/i);
  if (!match || !match[1] || !match[2]) return null;
  const id = Number.parseInt(match[2], 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  const kind = match[1].toLowerCase() as "session" | "flow" | "packet";
  return { kind, id };
}

export function EvidenceList({ evidence }: EvidenceListProps) {
  const { t } = useTranslation(["compare"]);
  const { navigateToEvidence } = useEvidenceNavigation();

  return (
    <div style={{ marginTop: "1.25rem" }}>
      <h3 style={{ margin: "0 0 0.75rem 0", fontSize: "1.05rem", fontWeight: 600, color: "var(--np-text)" }}>
        {t("evidence")}
      </h3>

      {evidence.length === 0 ? (
        <p style={{ color: "var(--np-subtext)", fontSize: "0.9rem" }}>
          {t("no_evidence")}
        </p>
      ) : (
        <ul role="list" style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {evidence.map((item, idx) => {
            const ref = parseEvidenceRef(item);
            return (
              <li key={idx} className="np-session-diff__evidence" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Icon name="search" style={{ width: 14, height: 14, color: "var(--np-accent)", flexShrink: 0 }} />
                {ref ? (
                  <button
                    type="button"
                    onClick={() => navigateToEvidence(ref, "compare")}
                    style={{ background: "none", border: "none", color: "inherit", font: "inherit", padding: 0, textAlign: "left", cursor: "pointer", textDecoration: "underline" }}
                  >
                    {item}
                  </button>
                ) : (
                  <span>{item}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
