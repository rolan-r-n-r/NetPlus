import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  side?: "left" | "right";
  closeLabel?: string;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  side = "right",
  closeLabel = "Close panel",
  footer,
  className,
  children,
}: DrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="np-drawer-v2__root">
      <div
        className="np-drawer-v2__backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn("np-drawer-v2", `np-drawer-v2--${side}`, className)}
      >
        <header className="np-drawer-v2__header">
          <h2 id={titleId} className="np-drawer-v2__title">
            {title}
          </h2>
          <button
            type="button"
            className="np-drawer-v2__close"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="np-drawer-v2__body">{children}</div>
        {footer && <footer className="np-drawer-v2__footer">{footer}</footer>}
      </div>
    </div>
  );
}
