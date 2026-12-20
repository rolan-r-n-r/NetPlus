import { useTranslation } from "react-i18next";
import { useSidebar } from "./RightRailContext";
import { Icon } from "../../icons";
import { useMediaQuery } from "../../hooks/useMediaQuery";

export function RightRailToggle() {
  const { t } = useTranslation("common");
  const { isCollapsed, isMobileOpen, toggleCollapsed, toggleMobile } = useSidebar();
  const isOverlayViewport = useMediaQuery("(max-width: 1280px)");

  function handleClick() {
    if (isOverlayViewport) {
      toggleMobile();
    } else {
      toggleCollapsed();
    }
  }

  const isExpanded = isOverlayViewport ? isMobileOpen : !isCollapsed;
  const label = isExpanded ? t("rail.collapse_panel") : t("rail.expand_panel");

  return (
    <button
      type="button"
      className={isExpanded ? "np-iconbtn np-sidebar-toggle np-sidebar-toggle--active" : "np-iconbtn np-sidebar-toggle"}
      onClick={handleClick}
      aria-label={label}
      aria-controls="netpulse-right-rail"
      aria-expanded={isExpanded}
      title={`${label} (Ctrl+\\)`}
    >
      <Icon name="sidebar" />
    </button>
  );
}
