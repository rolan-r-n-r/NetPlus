import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  align?: "start" | "end";
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

export function Popover({
  open,
  onOpenChange,
  trigger,
  align = "start",
  ariaLabel,
  className,
  children,
}: PopoverProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className={cn("np-popover-v2", className)}>
      <div className="np-popover-v2__trigger">{trigger}</div>
      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={cn("np-popover-v2__panel", `np-popover-v2__panel--${align}`)}
        >
          {children}
        </div>
      )}
    </div>
  );
}
