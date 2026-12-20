import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface RadioOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps<T extends string> {
  name: string;
  legend: ReactNode;
  options: readonly RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: "list" | "cards" | "chips";
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export function RadioGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  variant = "list",
  orientation = variant === "chips" ? "horizontal" : "vertical",
  className,
}: RadioGroupProps<T>) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, idx: number) => {
    const enabled = options
      .map((o, i) => (o.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(idx);
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = enabled[(pos + 1) % enabled.length] ?? null;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = enabled[(pos - 1 + enabled.length) % enabled.length] ?? null;
    }
    if (next !== null) {
      e.preventDefault();
      const opt = options[next];
      if (opt) {
        onChange(opt.value);
        inputRefs.current[next]?.focus();
      }
    }
  };

  return (
    <fieldset
      className={cn(
        "np-radio-v2",
        `np-radio-v2--${variant}`,
        `np-radio-v2--${orientation}`,
        className
      )}
    >
      <legend className="np-radio-v2__legend">{legend}</legend>
      <div className="np-radio-v2__group">
        {options.map((opt, idx) => {
          const checked = opt.value === value;
          return (
            <label
              key={opt.value}
              className={cn(
                "np-radio-v2__item",
                checked && "np-radio-v2__item--checked",
                opt.disabled && "np-radio-v2__item--disabled"
              )}
            >
              <input
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                disabled={opt.disabled}
                onChange={() => onChange(opt.value)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className="np-radio-v2__input"
              />
              <span className="np-radio-v2__content">
                <span className="np-radio-v2__label">{opt.label}</span>
                {opt.description && (
                  <span className="np-radio-v2__desc">{opt.description}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
