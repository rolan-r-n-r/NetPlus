import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, cleanup, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import axe from "axe-core";
import "../i18n";
import { ToastProvider } from "@netpulse/components";
import { ThemeProvider } from "../modes/useTheme";
import { DisclosureProvider } from "../modes/DisclosureContext";
import { EvidenceNavigationProvider } from "../context/EvidenceNavigationContext";
import { SidebarProvider } from "../components/RightRail/RightRailContext";
import { __resetForTest, setMonitor } from "../state/store";
import * as ipcModule from "../ipc";

import { Dashboard } from "../screens/Dashboard";
import { Journey } from "../screens/Journey";
import { Timeline } from "../screens/Timeline";
import { Monitoring } from "../screens/Monitoring";
import { Apps } from "../screens/Apps";
import { DiagnosticsScreen } from "../screens/Diagnostics";
import { ProtocolSandboxScreen } from "../screens/ProtocolSandbox";
import { FleetScreen } from "../screens/Fleet";
import { SessionDiffScreen } from "../screens/SessionDiff";
import { Settings } from "../screens/Settings";
import { Security } from "../screens/Security";
import { Assistant } from "../screens/Assistant";
import { Learn } from "../screens/Learn";
import { Explorer } from "../screens/Explorer";
import { Recordings } from "../screens/Recordings";
import { Replay } from "../screens/Replay";
import { Export } from "../screens/Export";
import { Plugins } from "../screens/Plugins";

const SCREENS = [
  ["Dashboard", Dashboard],
  ["Journey", Journey],
  ["Timeline", Timeline],
  ["Monitoring", Monitoring],
  ["Apps", Apps],
  ["Diagnostics", DiagnosticsScreen],
  ["ProtocolSandbox", ProtocolSandboxScreen],
  ["Fleet", FleetScreen],
  ["SessionDiff", SessionDiffScreen],
  ["Settings", Settings],
  ["Security", Security],
  ["Assistant", Assistant],
  ["Learn", Learn],
  ["Explorer", Explorer],
  ["Recordings", Recordings],
  ["Replay", Replay],
  ["Export", Export],
  ["Plugins", Plugins],
] as const;

const THEMES = ["light", "dark"] as const;

describe("M6 axe-core accessibility audit (18 screens x 2 themes)", () => {
  beforeEach(() => {
    __resetForTest();
    setMonitor({
      by_protocol: { dimension: "protocol", rows: [] },
      by_host: { dimension: "host", rows: [] },
      diagnoses: [],
      network_loss_indicators: 0,
      capture_drops: 0,
      processes: [],
      lineage: [],
    });
    vi.spyOn(ipcModule, "query").mockImplementation(async (q: any) => {
      switch (q?.kind) {
        case "listSessions":
          return { kind: "sessions", sessions: [] } as any;
        case "listRecordings":
          return { kind: "recordings", recordings: [] } as any;
        case "listPlugins":
          return { kind: "plugins", plugins: [] } as any;
        case "listFleetHosts":
          return { kind: "fleetHosts", hosts: [] } as any;
        case "explorerBrowse":
          return { kind: "explorerEntries", entries: [] } as any;
        case "getCurriculum":
          return {
            kind: "curriculum",
            modules: [],
            summary: {
              total_lessons: 0,
              completed_lessons: 0,
              mastered_lessons: 0,
              overall_mastery: 0,
              next_recommended_lesson_id: null,
            },
          } as any;
        case "securityFindings":
          return { kind: "findings", findings: [] } as any;
        case "replayState":
          return {
            kind: "replayState",
            state: {
              position_nanos: 0,
              total_nanos: 0,
              speed_percent: 100,
              playing: false,
              frame_index: 0,
              incomplete: false,
            },
          } as any;
        case "exportPreview":
          return {
            kind: "exportPreview",
            preview: {
              format: "json",
              level: "metadata_only",
              flows: 0,
              sessions: 0,
              hosts: 0,
              contains_payloads: false,
              sanitized: [],
              provenance: "NetPulse 0.1.0 · metadata-only",
            },
          } as any;
        case "healthCheck":
          return {
            kind: "health",
            status: {
              schema_version: 1,
              status: "healthy",
              uptime_secs: 10,
              capture_running: false,
              recording_active: false,
              active_flows: 0,
              active_sessions: 0,
              store_records: 0,
              checks: [],
              version: "0.1.0",
              api_version: 6,
            },
          } as any;
        default:
          return { kind: "narrativeFeed", cards: [] } as any;
      }
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  for (const theme of THEMES) {
    for (const [name, ScreenComponent] of SCREENS) {
      it(`${name} (${theme} theme) has zero critical/serious axe violations`, async () => {
        document.documentElement.setAttribute("data-theme", theme);
        let container!: HTMLElement;
        await act(async () => {
          const rendered = render(
            <ThemeProvider>
              <ToastProvider>
                <DisclosureProvider>
                  <EvidenceNavigationProvider>
                    <SidebarProvider>
                      <main>
                        <ScreenComponent />
                      </main>
                    </SidebarProvider>
                  </EvidenceNavigationProvider>
                </DisclosureProvider>
              </ToastProvider>
            </ThemeProvider>
          );
          container = rendered.container;
        });

        const results = await axe.run(container, {
          rules: {
            // jsdom does not compute external stylesheet contrast ratios accurately
            "color-contrast": { enabled: false },
          },
        });
        const severe = results.violations.filter(
          (v) => v.impact === "critical" || v.impact === "serious"
        );
        if (severe.length > 0) {
          throw new Error(
            `${name} (${theme}) axe violations:\n` +
              severe
                .map(
                  (v) =>
                    `  [${v.impact}] ${v.id}: ${v.help} (${v.nodes
                      .map((n) => n.target.join(" "))
                      .join(", ")})`
                )
                .join("\n")
          );
        }
        expect(severe).toEqual([]);
      });
    }
  }
});
