import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface TabItem<T extends string = string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
  panel?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "underline" | "pill";
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  variant = "underline",
  orientation = "horizontal",
  className,
}: TabsProps<T>) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeItem = items.find((i) => i.id === value);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const enabled = items
      .map((item, i) => (item.disabled ? -1 : i))
      .filter((i) => i >= 0);
    if (enabled.length === 0) return;

    const pos = enabled.indexOf(idx);
    const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
    const prevKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
    let nextIdx: number | null = null;

    if (e.key === nextKey) nextIdx = enabled[(pos + 1) % enabled.length] ?? null;
    else if (e.key === prevKey) nextIdx = enabled[(pos - 1 + enabled.length) % enabled.length] ?? null;
    else if (e.key === "Home") nextIdx = enabled[0] ?? null;
    else if (e.key === "End") nextIdx = enabled[enabled.length - 1] ?? null;

    if (nextIdx !== null) {
      e.preventDefault();
      const target = items[nextIdx];
      if (target) {
        onChange(target.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div
      className={cn(
        "np-tabs-v2",
        `np-tabs-v2--${variant}`,
        `np-tabs-v2--${orientation}`,
        className
      )}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation={orientation}
        className="np-tabs-v2__list"
      >
        {items.map((item, idx) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${baseId}-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={item.panel ? `${baseId}-panel-${item.id}` : undefined}
              tabIndex={active ? 0 : -1}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn("np-tabs-v2__tab", active && "np-tabs-v2__tab--active")}
            >
              {item.icon && (
                <span className="np-tabs-v2__icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="np-tabs-v2__badge np-tabular">{item.badge}</span>
              )}
            </button>
          );
        })}
      </div>
      {activeItem?.panel && (
        <div
          id={`${baseId}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          className="np-tabs-v2__panel"
        >
          {activeItem.panel}
        </div>
      )}
    </div>
  );
}
