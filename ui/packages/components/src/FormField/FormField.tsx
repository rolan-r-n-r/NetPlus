import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export interface FormFieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("np-field", Boolean(error) && "np-field--invalid", className)}>
      <label htmlFor={id} className="np-field__label">
        <span>{label}</span>
        {required && (
          <span className="np-field__req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="np-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="np-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
