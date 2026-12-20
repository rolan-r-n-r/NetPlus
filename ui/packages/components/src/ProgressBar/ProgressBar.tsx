import { memo } from "react";
import { cn } from "../utils/cn";

export type ProgressTone = "accent" | "good" | "notable" | "finding" | "confidence";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  valueText?: string;
  tone?: ProgressTone;
  showValue?: boolean;
  className?: string;
}

export const ProgressBar = memo(function ProgressBar({
  value,
  max = 100,
  label,
  valueText,
  tone = "accent",
  showValue = false,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(safeMax, Number.isFinite(value) ? value : 0));
  const pct = (clamped / safeMax) * 100;

  return (
    <div className={cn("np-progress-v2", className)}>
      <div
        className="np-progress-v2__track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuetext={valueText}
      >
        <div
          className={cn("np-progress-v2__fill", `np-progress-v2__fill--${tone}`)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showValue && (
        <span className="np-progress-v2__val np-tabular">
          {valueText ?? `${Math.round(pct)}%`}
        </span>
      )}
    </div>
  );
});

ProgressBar.displayName = "ProgressBar";
