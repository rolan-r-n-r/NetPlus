import { Fragment, memo, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface BreadcrumbItem {
  label: ReactNode;
  onClick?: () => void;
  current?: boolean;
}

export interface BreadcrumbProps {
  items: readonly BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
}

export const Breadcrumb = memo(function Breadcrumb({
  items,
  ariaLabel = "Breadcrumb",
  className,
}: BreadcrumbProps) {
  return (
    <nav aria-label={ariaLabel} className={cn("np-breadcrumb", className)}>
      <ol className="np-breadcrumb__list">
        {items.map((item, idx) => {
          const isLast = item.current ?? idx === items.length - 1;
          return (
            <Fragment key={idx}>
              {idx > 0 && (
                <li className="np-breadcrumb__sep" aria-hidden="true">
                  /
                </li>
              )}
              <li
                className={cn(isLast && "np-breadcrumb__current")}
                aria-current={isLast ? "page" : undefined}
              >
                {item.onClick && !isLast ? (
                  <button
                    type="button"
                    className="np-breadcrumb__link"
                    onClick={item.onClick}
                  >
                    {item.label}
                  </button>
                ) : (
                  item.label
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
});

Breadcrumb.displayName = "Breadcrumb";
