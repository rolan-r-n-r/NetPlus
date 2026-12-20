import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSidebar } from "./RightRailContext";
import { RightRailTabs } from "./RightRailTabs";
import { ScreenContextCard } from "./ScreenContextCard";
import { SessionCard } from "./SessionCard";
import { TopHostsCard } from "./TopHostsCard";
import { CapabilityCard } from "./CapabilityCard";
import { ModeSwitchCard } from "./ModeSwitchCard";
import { Icon } from "../../icons";
import { useEvidenceNavigation } from "../../context/EvidenceNavigationContext";
import { useMediaQuery } from "../../hooks/useMediaQuery";

export function RightRail() {
  const { t } = useTranslation("common");
  const { isCollapsed, isMobileOpen, activeTab, closeMobile } = useSidebar();
  const { screen } = useEvidenceNavigation();
  const isOverlayViewport = useMediaQuery("(max-width: 1280px)");

  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Auto-close mobile drawer on route navigation
  useEffect(() => {
    if (isMobileOpen) {
      closeMobile();
    }
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Body scroll lock and focus management for overlay drawer
  useEffect(() => {
    if (!isMobileOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else if (drawerRef.current) {
      drawerRef.current.focus();
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMobile();
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (first && last) {
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [isMobileOpen, closeMobile]);

  const isVisible = isOverlayViewport ? isMobileOpen : !isCollapsed;

  return (
    <>
      <div
        className={isMobileOpen ? "np-rail-backdrop np-rail-backdrop--open" : "np-rail-backdrop"}
        onClick={closeMobile}
        aria-hidden="true"
      />

      <aside
        id="netpulse-right-rail"
        ref={drawerRef}
        tabIndex={-1}
        data-mobile-open={isMobileOpen}
        className={`np-rail-right ${isCollapsed ? "np-rail-right--collapsed" : ""} ${
          isMobileOpen ? "np-rail-right--mobile-open np-rail-right--open" : ""
        }`}
        aria-label={t("rail.context_tab")}
        aria-hidden={!isVisible}
      >
        <div className="np-rail-mobile-header">
          <span className="np-rail-mobile-header__title">{t("rail.context_title")}</span>
          <button
            ref={closeButtonRef}
            type="button"
            className="np-iconbtn np-rail-mobile-header__close"
            onClick={closeMobile}
            aria-label={t("rail.close_panel")}
            title={t("actions.close")}
          >
            <Icon name="close" />
          </button>
        </div>

        {isVisible && (
          <div className="np-rail-header">
            <RightRailTabs isCollapsed={isCollapsed && !isMobileOpen} />
          </div>
        )}

        {isVisible && (
          <div className="np-rail-content">
            {activeTab === "context" && (
              <div id="tabpanel-context" className="np-rail-tabpanel" role="tabpanel" aria-labelledby="tab-context">
                <ScreenContextCard />
              </div>
            )}

            {activeTab === "session" && (
              <div id="tabpanel-session" className="np-rail-tabpanel" role="tabpanel" aria-labelledby="tab-session">
                <SessionCard />
                <TopHostsCard />
              </div>
            )}

            {activeTab === "system" && (
              <div id="tabpanel-system" className="np-rail-tabpanel" role="tabpanel" aria-labelledby="tab-system">
                <CapabilityCard />
                <ModeSwitchCard />
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
