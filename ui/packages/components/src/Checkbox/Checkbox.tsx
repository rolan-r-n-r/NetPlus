import { forwardRef, memo, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: ReactNode;
  description?: ReactNode;
}

export const Checkbox = memo(
  forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
    { label, description, id, className, ...props },
    ref
  ) {
    const fallbackId = useId();
    const inputId = id ?? fallbackId;

    return (
      <div className={cn("np-checkbox-v2", className)}>
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className="np-checkbox-v2__input"
          {...props}
        />
        {(label || description) && (
          <label htmlFor={inputId} className="np-checkbox-v2__label">
            {label && <span className="np-checkbox-v2__text">{label}</span>}
            {description && (
              <span className="np-checkbox-v2__desc">{description}</span>
            )}
          </label>
        )}
      </div>
    );
  })
);

Checkbox.displayName = "Checkbox";
