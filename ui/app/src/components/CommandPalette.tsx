import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, SearchInput } from "@netpulse/components";
import { Icon, type IconName } from "../icons";

export interface CommandPaletteItem {
  id: string;
  label: string;
  group: string;
  icon: IconName;
  keywords?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: readonly CommandPaletteItem[];
  placeholder?: string;
  title?: string;
  emptyLabel?: string;
}

export function CommandPalette({
  open,
  onClose,
  items,
  placeholder = "Jump to screen or action…",
  title = "Quick Jump",
  emptyLabel = "No matching commands.",
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const runItem = (item?: CommandPaletteItem) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="np-cmdk">
        <SearchInput
          ref={inputRef}
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery("")}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((i) =>
                filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
              );
            } else if (e.key === "Enter") {
              e.preventDefault();
              runItem(filtered[activeIndex]);
            }
          }}
        />
        <ul className="np-cmdk__list" role="listbox" aria-label={title}>
          {filtered.length === 0 ? (
            <li className="np-cmdk__empty">{emptyLabel}</li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.id} role="option" aria-selected={idx === activeIndex}>
                <button
                  type="button"
                  className={
                    idx === activeIndex
                      ? "np-cmdk__item np-cmdk__item--active"
                      : "np-cmdk__item"
                  }
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                >
                  <Icon name={item.icon} style={{ width: "16px", height: "16px" }} />
                  <span className="np-cmdk__label">{item.label}</span>
                  <span className="np-cmdk__group">{item.group}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </Modal>
  );
}
