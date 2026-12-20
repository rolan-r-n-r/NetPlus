// The application shell — Soft Signal v2: labeled collapsible sidebar, flat
// 52px top bar with breadcrumb & capture control, per-screen ErrorBoundary,
// URL hash navigation, reactive RightRail, and ThemeProvider.

import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Interface as InterfaceDto } from "@netpulse/contract";
import { changeLanguage, SUPPORTED_LANGUAGES, type Language } from "./i18n";
import { DisclosureProvider, useDisclosure } from "./modes/DisclosureContext";
import { ToastProvider } from "@netpulse/components";
import { ThemeProvider, useTheme } from "./modes/useTheme";
import { useLiveData } from "./state/useLiveData";
import { checkBackendHealth, command, query } from "./ipc";
import { Icon, type IconName } from "./icons";
import { Dashboard } from "./screens/Dashboard";
import { Timeline } from "./screens/Timeline";
import { Monitoring } from "./screens/Monitoring";
import { Apps } from "./screens/Apps";
import { Journey } from "./screens/Journey";
import { Learn } from "./screens/Learn";
import { Explorer } from "./screens/Explorer";
import { Security } from "./screens/Security";
import { Assistant } from "./screens/Assistant";
import { Recordings } from "./screens/Recordings";
import { Replay } from "./screens/Replay";
import { Export } from "./screens/Export";
import { Plugins } from "./screens/Plugins";
import { DiagnosticsScreen } from "./screens/Diagnostics";
import { ProtocolSandboxScreen } from "./screens/ProtocolSandbox";
import { FleetScreen } from "./screens/Fleet";
import { SessionDiffScreen } from "./screens/SessionDiff";
import { Settings } from "./screens/Settings";
import { CommandPalette, type CommandPaletteItem } from "./components/CommandPalette";
import {
  EvidenceNavigationProvider,
  useEvidenceNavigation,
  type Screen,
} from "./context/EvidenceNavigationContext";
import { SidebarProvider, useSidebar, RightRailToggle, RightRail } from "./components/RightRail";

type NavItemDef = {
  icon: IconName;
  labelKey: `navigation.${Screen}`;
};

const NAV_ITEMS: Record<Screen, NavItemDef> = {
  dashboard: { icon: "dashboard", labelKey: "navigation.dashboard" },
  journey: { icon: "journey", labelKey: "navigation.journey" },
  timeline: { icon: "timeline", labelKey: "navigation.timeline" },
  monitoring: { icon: "monitoring", labelKey: "navigation.monitoring" },
  apps: { icon: "apps", labelKey: "navigation.apps" },
  diagnostics: { icon: "diagnostics", labelKey: "navigation.diagnostics" },
  sandbox: { icon: "sandbox", labelKey: "navigation.sandbox" },
  fleet: { icon: "fleet", labelKey: "navigation.fleet" },
  compare: { icon: "compare", labelKey: "navigation.compare" },
  settings: { icon: "settings", labelKey: "navigation.settings" },
  security: { icon: "security", labelKey: "navigation.security" },
  assistant: { icon: "assistant", labelKey: "navigation.assistant" },
  learn: { icon: "learn", labelKey: "navigation.learn" },
  explorer: { icon: "explorer", labelKey: "navigation.explorer" },
  recordings: { icon: "recordings", labelKey: "navigation.recordings" },
  replay: { icon: "replay", labelKey: "navigation.replay" },
  export: { icon: "export", labelKey: "navigation.export" },
  plugins: { icon: "plugins", labelKey: "navigation.plugins" },
};

type NavGroupId = "observe" | "analyze" | "learn" | "lifecycle";

type NavGroupDef = {
  id: NavGroupId;
  labelKey: `nav_groups.${NavGroupId}`;
  itemIds: readonly Screen[];
};

const NAV_GROUPS: readonly NavGroupDef[] = [
  {
    id: "observe",
    labelKey: "nav_groups.observe",
    itemIds: ["dashboard", "journey", "timeline", "monitoring", "apps"],
  },
  {
    id: "analyze",
    labelKey: "nav_groups.analyze",
    itemIds: ["diagnostics", "sandbox", "fleet", "compare", "security", "assistant"],
  },
  {
    id: "learn",
    labelKey: "nav_groups.learn",
    itemIds: ["learn", "explorer"],
  },
  {
    id: "lifecycle",
    labelKey: "nav_groups.lifecycle",
    itemIds: ["recordings", "replay", "export", "plugins", "settings"],
  },
] as const;

const LEFT_NAV_KEY = "netpulse.sidebar.left.collapsed";

function readLeftNavCollapsed(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(LEFT_NAV_KEY) === "true";
  } catch {
    return false;
  }
}

function CaptureControl({ onAnnounce }: { onAnnounce?: (msg: string) => void }) {
  const { t } = useTranslation("common");
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [interfaces, setInterfaces] = useState<InterfaceDto[]>([]);
  const [ifaceId, setIfaceId] = useState(0);

  useEffect(() => {
    let cancelled = false;
    query({ kind: "interfaces" })
      .then((res) => {
        if (!cancelled && res.kind === "interfaces") setInterfaces(res.interfaces);
      })
      .catch(() => {});

    checkBackendHealth()
      .then((health) => {
        if (!cancelled && health) {
          setRunning(health.capture_running);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      if (running) {
        await command({ kind: "stopCapture", iface_id: ifaceId });
        setRunning(false);
        onAnnounce?.(t("capture.stopped_announcement"));
      } else {
        await command({ kind: "startCapture", iface_id: ifaceId });
        setRunning(true);
        onAnnounce?.(t("capture.capturing_announcement"));
      }
    } catch (e) {
      if (!running) setRunning(false);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="np-capture" title={error ?? undefined}>
      {running && <span className="np-capture__dot" aria-hidden="true" />}
      <select
        className="np-capture__iface"
        value={ifaceId}
        disabled={running || busy}
        aria-label={t("capture.select_adapter")}
        onChange={(e) => setIfaceId(Number(e.target.value))}
      >
        <option value={0}>{t("capture.default_adapter")}</option>
        {interfaces.map((i) => (
          <option key={i.id} value={i.id}>
            {i.description ?? i.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-pressed={running}
        aria-live="polite"
        className={running ? "np-btn np-capture__btn--live" : "np-btn np-btn--primary"}
        onClick={toggle}
        disabled={busy}
      >
        {busy ? "…" : running ? t("actions.stop_capture") : t("actions.start_capture")}
      </button>
      {error && (
        <span className="np-capture__err" role="alert" title={error}>
          {error}
        </span>
      )}
    </div>
  );
}

function ThemeToggle() {
  const { t } = useTranslation("common");
  const [theme, toggle] = useTheme();
  const label = theme === "dark" ? t("shell.theme_to_light") : t("shell.theme_to_dark");
  return (
    <button
      type="button"
      className="np-iconbtn"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
}

function LanguageToggle() {
  const { i18n, t } = useTranslation("common");
  const rawLang = (i18n.language || "en").split("-")[0] || "en";
  const currentIdx = Math.max(
    0,
    SUPPORTED_LANGUAGES.findIndex((lang) => lang === rawLang)
  );
  const currentLang: Language = SUPPORTED_LANGUAGES[currentIdx] ?? "en";

  function cycleLanguage() {
    const nextLang: Language =
      SUPPORTED_LANGUAGES[(currentIdx + 1) % SUPPORTED_LANGUAGES.length] ?? "en";
    void changeLanguage(i18n, nextLang);
  }

  return (
    <button
      type="button"
      className="np-iconbtn np-lang-toggle"
      onClick={cycleLanguage}
      aria-label={t("language.switch_language")}
      title={`${t("language.switch_language")}: ${currentLang.toUpperCase()}`}
    >
      {currentLang.toUpperCase()}
    </button>
  );
}

interface ScreenErrorBoundaryProps {
  children: ReactNode;
  title: string;
  retryLabel: string;
}

class ScreenErrorBoundary extends Component<
  ScreenErrorBoundaryProps,
  { hasError: boolean; error: string }
> {
  state = { hasError: false, error: "" };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: unknown, errorInfo: unknown) {
    console.error("NetPulse UI Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="np-error-boundary" role="alert">
          <h2 className="np-error-boundary__title">
            <Icon name="alertTriangle" style={{ width: "20px", height: "20px" }} />
            <span>{this.props.title}</span>
          </h2>
          <pre className="np-error-boundary__pre">{this.state.error}</pre>
          <div>
            <button
              type="button"
              className="np-btn np-btn--primary"
              onClick={() => this.setState({ hasError: false, error: "" })}
            >
              {this.props.retryLabel}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function findGroupForScreen(screen: Screen): NavGroupDef {
  return NAV_GROUPS.find((g) => g.itemIds.includes(screen)) ?? NAV_GROUPS[0]!;
}

function Shell() {
  const { screen, setScreen } = useEvidenceNavigation();
  const { t } = useTranslation("common");
  const { isCollapsed } = useSidebar();
  const { depth, setDepth } = useDisclosure();
  const [, toggleTheme] = useTheme();
  const [announcement, setAnnouncement] = useState("");
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(readLeftNavCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);

  useLiveData();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      } else if (e.key === "Escape" && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 961px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileNavOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const paletteItems: CommandPaletteItem[] = [
    ...NAV_GROUPS.flatMap((g) =>
      g.itemIds.map((id) => ({
        id: `nav-${id}`,
        label: t(NAV_ITEMS[id].labelKey),
        group: t(g.labelKey),
        icon: NAV_ITEMS[id].icon,
        onSelect: () => handleNavClick(id),
      }))
    ),
    {
      id: "act-theme",
      label: `${t("shell.theme_to_light")} / ${t("shell.theme_to_dark")}`,
      group: t("navigation.settings"),
      icon: "moon",
      keywords: "theme dark light appearance",
      onSelect: () => toggleTheme(),
    },
    {
      id: "act-depth-beginner",
      label: `${t("rail.view_density")}: ${t("depth.beginner")}`,
      group: t("navigation.settings"),
      icon: "settings",
      keywords: "depth beginner simple",
      onSelect: () => setDepth("beginner"),
    },
    {
      id: "act-depth-expert",
      label: `${t("rail.view_density")}: ${t("depth.expert")}`,
      group: t("navigation.settings"),
      icon: "settings",
      keywords: "depth expert advanced",
      onSelect: () => setDepth("expert"),
    },
  ];

  const toggleLeftCollapsed = () => {
    setLeftCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LEFT_NAV_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleNavClick = (id: Screen) => {
    setScreen(id);
    setMobileNavOpen(false);
  };

  const activeGroup = findGroupForScreen(screen);

  return (
    <div
      className="np-app"
      data-depth={depth}
      data-sidebar-collapsed={leftCollapsed}
      data-right-rail-collapsed={isCollapsed}
    >
      <a href="#main-content" className="np-skip-link">
        {t("shell.skip_to_content")}
      </a>

      <div className="np-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {mobileNavOpen && (
        <div
          className="np-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <nav
        className={mobileNavOpen ? "np-nav np-nav--mobile-open" : "np-nav"}
        aria-label={t("shell.primary_nav")}
      >
        <div className="np-nav__brand-row">
          <div className="np-nav__brand-identity">
            <div className="np-nav__brand" aria-hidden="true">
              <Icon name="brand" />
            </div>
            <span className="np-nav__wordmark">{t("app_name")}</span>
          </div>
          <button
            type="button"
            className="np-nav__collapse-btn"
            onClick={toggleLeftCollapsed}
            aria-label={leftCollapsed ? t("shell.expand_sidebar") : t("shell.collapse_sidebar")}
            aria-expanded={!leftCollapsed}
            title={leftCollapsed ? t("shell.expand_sidebar") : t("shell.collapse_sidebar")}
          >
            <Icon name={leftCollapsed ? "chevronRight" : "chevronLeft"} />
          </button>
          <button
            type="button"
            className="np-nav__collapse-btn np-nav__mobile-close-btn"
            onClick={() => setMobileNavOpen(false)}
            aria-label={t("shell.close_menu")}
            title={t("shell.close_menu")}
          >
            <Icon name="close" />
          </button>
        </div>

        {NAV_GROUPS.map((group, groupIdx) => (
          <section
            key={group.id}
            className="np-nav__group"
            role="group"
            aria-labelledby={`nav-group-${group.id}`}
          >
            {groupIdx > 0 && <hr className="np-nav__divider" aria-hidden="true" />}
            <h2
              id={`nav-group-${group.id}`}
              className="np-nav__group-label"
              title={t(group.labelKey)}
            >
              {t(group.labelKey)}
            </h2>
            <ul className="np-nav__items" role="list">
              {group.itemIds.map((id) => {
                const item = NAV_ITEMS[id];
                const label = t(item.labelKey);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      title={label}
                      data-label={label}
                      aria-label={label}
                      aria-current={id === screen ? "page" : undefined}
                      className={
                        id === screen ? "np-nav__item np-nav__item--active" : "np-nav__item"
                      }
                      onClick={() => handleNavClick(id)}
                    >
                      <Icon name={item.icon} />
                      <span className="np-nav__item-label">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <div className="np-nav__footer">
          <div className="np-nav__footer-actions">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </div>
      </nav>

      <div className="np-main">
        <header className="np-header">
          <button
            type="button"
            className="np-iconbtn np-mobile-menu-btn"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? t("shell.close_menu") : t("shell.open_menu")}
            aria-expanded={mobileNavOpen}
          >
            <Icon name={mobileNavOpen ? "close" : "sidebar"} />
          </button>

          <nav className="np-breadcrumb" aria-label="Breadcrumb">
            <ol className="np-breadcrumb__list">
              <li>{t(activeGroup.labelKey)}</li>
              <li className="np-breadcrumb__sep" aria-hidden="true">
                /
              </li>
              <li className="np-breadcrumb__current" aria-current="page">
                {t(`screen_titles.${screen}`)}
              </li>
            </ol>
          </nav>

          <span className="np-header__spacer" />
          <button
            type="button"
            className="np-cmdk-trigger"
            onClick={() => setCmdkOpen(true)}
            aria-label={t("actions.search")}
            title="Ctrl+K / ⌘K"
          >
            <Icon name="search" style={{ width: "14px", height: "14px" }} />
            <span>{t("actions.search")}…</span>
            <kbd>⌘K</kbd>
          </button>
          <CaptureControl onAnnounce={setAnnouncement} />
          <RightRailToggle />
        </header>

        <main id="main-content" key={screen} tabIndex={-1}>
          <ScreenErrorBoundary
            key={`eb-${screen}`}
            title={t("shell.error_title")}
            retryLabel={t("shell.error_retry")}
          >
            {screen === "dashboard" && <Dashboard />}
            {screen === "journey" && <Journey />}
            {screen === "timeline" && <Timeline />}
            {screen === "monitoring" && <Monitoring />}
            {screen === "apps" && <Apps />}
            {screen === "diagnostics" && <DiagnosticsScreen />}
            {screen === "sandbox" && <ProtocolSandboxScreen />}
            {screen === "fleet" && <FleetScreen />}
            {screen === "compare" && <SessionDiffScreen />}
            {screen === "security" && <Security />}
            {screen === "assistant" && <Assistant />}
            {screen === "learn" && <Learn />}
            {screen === "explorer" && <Explorer />}
            {screen === "recordings" && <Recordings />}
            {screen === "replay" && <Replay />}
            {screen === "export" && <Export />}
            {screen === "plugins" && <Plugins />}
            {screen === "settings" && <Settings />}
          </ScreenErrorBoundary>
        </main>
      </div>

      <RightRail />
      <CommandPalette
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        items={paletteItems}
      />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <DisclosureProvider>
          <EvidenceNavigationProvider>
            <SidebarProvider>
              <Shell />
            </SidebarProvider>
          </EvidenceNavigationProvider>
        </DisclosureProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
