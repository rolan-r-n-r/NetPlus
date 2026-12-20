import { useTranslation } from "react-i18next";
import { Button, Input } from "@netpulse/components";
import type { SessionSummary } from "@netpulse/contract";
import { parseSessionId } from "../../hooks/useCompareController";

export interface CompareControlsProps {
  sessionA: number;
  sessionB: number;
  sessions?: SessionSummary[];
  onSessionAChange: (val: number) => void;
  onSessionBChange: (val: number) => void;
  onSwap: () => void;
  onCompare: () => void;
  isComparing: boolean;
}

export function CompareControls({
  sessionA,
  sessionB,
  sessions = [],
  onSessionAChange,
  onSessionBChange,
  onSwap,
  onCompare,
  isComparing,
}: CompareControlsProps) {
  const { t } = useTranslation(["compare"]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCompare();
  };

  return (
    <form className="np-session-diff__controls" onSubmit={handleSubmit} noValidate style={{ marginBottom: "1.5rem" }}>
      <fieldset
        className="np-session-diff__fieldset"
        disabled={isComparing}
      >
        <div style={{ flex: "1 1 200px" }}>
          <label htmlFor="compare-session-a" style={{ display: "block", fontSize: "var(--np-fs-xs)", fontWeight: 600, color: "var(--np-text-dim)", marginBottom: "0.35rem" }}>
            {t("select_baseline")}
          </label>
          <Input
            id="compare-session-a"
            list="compare-session-options"
            type="number"
            min={1}
            value={sessionA}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onSessionAChange(parseSessionId(e.target.value))}
            placeholder={t("select_baseline")}
          />
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", height: "100%", paddingTop: "1.35rem" }}>
          <Button
            variant="standard"
            onClick={onSwap}
            title={t("swap_btn")}
          >
            ⇄ {t("swap_btn")}
          </Button>
        </div>

        <div style={{ flex: "1 1 200px" }}>
          <label htmlFor="compare-session-b" style={{ display: "block", fontSize: "var(--np-fs-xs)", fontWeight: 600, color: "var(--np-text-dim)", marginBottom: "0.35rem" }}>
            {t("select_target")}
          </label>
          <Input
            id="compare-session-b"
            list="compare-session-options"
            type="number"
            min={1}
            value={sessionB}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onSessionBChange(parseSessionId(e.target.value))}
            placeholder={t("select_target")}
          />
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", height: "100%", paddingTop: "1.35rem" }}>
          <Button type="submit" variant="primary" busy={isComparing} disabled={isComparing}>
            {t("run_diff")}
          </Button>
        </div>
      </fieldset>
      {sessions.length > 0 && (
        <datalist id="compare-session-options">
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.domain ? `#${s.id} — ${s.domain}` : `#${s.id}`}
            </option>
          ))}
        </datalist>
      )}
    </form>
  );
}
