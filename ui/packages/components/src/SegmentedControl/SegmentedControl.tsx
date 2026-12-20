import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const enabledIndices = options
      .map((opt, i) => (opt.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabledIndices.length === 0) return;

    const pos = enabledIndices.indexOf(idx);
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = enabledIndices[(pos + 1) % enabledIndices.length] ?? null;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length] ?? null;
    } else if (e.key === "Home") {
      nextIdx = enabledIndices[0] ?? null;
    } else if (e.key === "End") {
      nextIdx = enabledIndices[enabledIndices.length - 1] ?? null;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const next = options[nextIdx];
      if (next) {
        onChange(next.value);
        btnRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "np-seg-v2",
        size === "sm" && "np-seg-v2--sm",
        fullWidth && "np-seg-v2--full",
        className
      )}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.ariaLabel}
            tabIndex={active ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn("np-seg-v2__item", active && "np-seg-v2__item--active")}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
