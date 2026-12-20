import { forwardRef, memo } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "../utils/cn";

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  onClear?: () => void;
  clearLabel?: string;
  loading?: boolean;
  shortcut?: string;
}

export const SearchInput = memo(
  forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
    {
      onClear,
      clearLabel = "Clear search",
      loading = false,
      shortcut,
      value,
      className,
      onKeyDown,
      ...props
    },
    ref
  ) {
    const hasValue = Boolean(value && String(value).length > 0);

    return (
      <div className={cn("np-search-v2", className)}>
        <svg
          className="np-search-v2__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          ref={ref}
          type="search"
          role="searchbox"
          value={value}
          onKeyDown={(e) => {
            if (e.key === "Escape" && hasValue && onClear) {
              e.stopPropagation();
              onClear();
            }
            onKeyDown?.(e);
          }}
          className="np-search-v2__input"
          {...props}
        />
        {loading && <span className="np-spinner np-spinner--sm np-search-v2__spinner" aria-hidden="true" />}
        {hasValue && onClear && (
          <button
            type="button"
            className="np-search-v2__clear"
            onClick={onClear}
            aria-label={clearLabel}
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
        {!hasValue && !loading && shortcut && (
          <kbd className="np-search-v2__kbd" aria-hidden="true">
            {shortcut}
          </kbd>
        )}
      </div>
    );
  })
);

SearchInput.displayName = "SearchInput";
