import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useSidebar, type RightRailTab } from "./RightRailContext";
import { Icon } from "../../icons";

const TABS: {
  id: RightRailTab;
  labelKey: "rail.context_tab" | "rail.session_tab" | "rail.system_tab";
  icon: "context" | "session" | "system";
}[] = [
  { id: "context", labelKey: "rail.context_tab", icon: "context" },
  { id: "session", labelKey: "rail.session_tab", icon: "session" },
  { id: "system", labelKey: "rail.system_tab", icon: "system" },
];

export function RightRailTabs({ isCollapsed }: { isCollapsed?: boolean }) {
  const { t } = useTranslation("common");
  const { activeTab, setActiveTab, setCollapsed } = useSidebar();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleSelect(id: RightRailTab) {
    setActiveTab(id);
    if (isCollapsed) {
      setCollapsed(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const target = TABS[nextIndex];
      if (target) {
        handleSelect(target.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  return (
    <div className="np-rail-tabs" role="tablist" aria-label={t("rail.sidebar_tabs_aria")}>
      {TABS.map((tab, idx) => {
        const isActive = activeTab === tab.id;
        const label = t(tab.labelKey);
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            className={isActive ? "np-rail-tab np-rail-tab--active" : "np-rail-tab"}
            onClick={() => handleSelect(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            title={label}
          >
            <Icon name={tab.icon} />
            <span className="np-rail-tab__label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
