import { forwardRef, memo } from "react";
import type { SelectHTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  children?: ReactNode;
}

export const Select = memo(
  forwardRef<HTMLSelectElement, SelectProps>(function Select(
    { invalid = false, className, children, ...props },
    ref
  ) {
    return (
      <select
        ref={ref}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={cn("np-select-v2", invalid && "np-select-v2--invalid", className)}
        {...props}
      >
        {children}
      </select>
    );
  })
);

Select.displayName = "Select";
