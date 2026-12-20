import { Fragment, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  render: (row: T) => ReactNode;
}

export interface DataTableSort {
  key: string;
  direction: "asc" | "desc";
}

export interface DataTableProps<T> {
  caption: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string | number;
  sort?: DataTableSort;
  onSort?: (key: string) => void;
  expandedKeys?: ReadonlySet<string | number>;
  renderExpanded?: (row: T) => ReactNode;
  emptyState?: ReactNode;
  className?: string;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSort,
  expandedKeys,
  renderExpanded,
  emptyState,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <div className={cn("np-table-v2-empty", className)}>{emptyState}</div>;
  }

  return (
    <div className={cn("np-table-v2-wrap", className)}>
      <table className="np-table-v2">
        <caption className="np-sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => {
              const isSorted = sort?.key === col.key;
              const ariaSort = isSorted
                ? sort?.direction === "asc"
                  ? "ascending"
                  : "descending"
                : col.sortable
                ? "none"
                : undefined;

              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(col.align && `np-table-v2__align-${col.align}`)}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      className="np-table-v2__sort"
                      onClick={() => onSort(col.key)}
                    >
                      <span>{col.header}</span>
                      <span aria-hidden="true" className="np-table-v2__sort-glyph">
                        {isSorted ? (sort?.direction === "asc" ? "↑" : "↓") : "↕"}
                      </span>
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            const isExpanded = Boolean(expandedKeys?.has(key));
            return (
              <Fragment key={key}>
                <tr className={cn(isExpanded && "np-table-v2__row--expanded")}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(col.align && `np-table-v2__align-${col.align}`)}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
                {isExpanded && renderExpanded && (
                  <tr className="np-table-v2__expanded-row">
                    <td colSpan={columns.length}>{renderExpanded(row)}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
