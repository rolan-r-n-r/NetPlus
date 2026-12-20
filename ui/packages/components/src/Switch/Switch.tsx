import { forwardRef, memo } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export interface SwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  busy?: boolean;
}

export const Switch = memo(
  forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
    { checked, onChange, label, busy = false, disabled, className, ...props },
    ref
  ) {
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={busy || undefined}
        disabled={disabled || busy}
        className={cn(
          "np-switch-v2",
          checked && "np-switch-v2--checked",
          className
        )}
        onClick={() => onChange(!checked)}
        {...props}
      >
        <span className="np-switch-v2__track" aria-hidden="true">
          <span className="np-switch-v2__thumb" />
        </span>
        {label && <span className="np-switch-v2__label">{label}</span>}
      </button>
    );
  })
);

Switch.displayName = "Switch";
