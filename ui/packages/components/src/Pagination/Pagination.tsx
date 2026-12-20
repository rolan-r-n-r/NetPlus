import { memo } from "react";
import { cn } from "../utils/cn";

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
  prevLabel?: string;
  nextLabel?: string;
  className?: string;
}

export const Pagination = memo(function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  ariaLabel = "Pagination",
  prevLabel = "Previous",
  nextLabel = "Next",
  className,
}: PaginationProps) {
  if (total <= 0 || pageSize <= 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(totalPages, Math.max(1, page));
  const start = (current - 1) * pageSize + 1;
  const end = Math.min(total, current * pageSize);

  return (
    <nav aria-label={ariaLabel} className={cn("np-pagination-v2", className)}>
      <span className="np-pagination-v2__summary np-tabular">
        {start}–{end} / {total}
      </span>
      <div className="np-pagination-v2__actions">
        <button
          type="button"
          className="np-btn np-btn--sm"
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
          aria-label={prevLabel}
        >
          {prevLabel}
        </button>
        <span className="np-pagination-v2__page np-tabular" aria-current="page">
          {current} / {totalPages}
        </span>
        <button
          type="button"
          className="np-btn np-btn--sm"
          disabled={current >= totalPages}
          onClick={() => onPageChange(current + 1)}
          aria-label={nextLabel}
        >
          {nextLabel}
        </button>
      </div>
    </nav>
  );
});

Pagination.displayName = "Pagination";
