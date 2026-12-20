import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom";
import "../i18n";
import { App } from "../App";
import * as ipc from "../ipc";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "#/");
  vi.restoreAllMocks();
});

describe("Settings Screen & CommandPalette", () => {
  it("opens CommandPalette with Ctrl+K and navigates to Settings", async () => {
    vi.spyOn(ipc, "query").mockResolvedValue({
      kind: "health",
      status: {
        schema_version: 1,
        status: "healthy",
        uptime_secs: 10,
        capture_running: false,
        active_flows: 0,
        active_sessions: 0,
        store_records: 0,
        checks: [],
        version: "0.1.0",
        api_version: 6,
      },
    } as any);

    render(<App />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Quick Jump" })).toBeInTheDocument();

    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "Settings" } });
    fireEvent.keyDown(search, { key: "Enter" });

    expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Appearance" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Privacy & AI" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "System & API" })).toBeInTheDocument();

    // Switch theme preference to dark via SegmentedControl
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    // Check Privacy tab zero-egress guarantee
    fireEvent.click(screen.getByRole("tab", { name: "Privacy & AI" }));
    expect(screen.getByText(/Zero-Egress Guarantee/i)).toBeInTheDocument();
    expect(screen.getByText(/Local Template/i)).toBeInTheDocument();

    // Check System tab displays API version v6
    fireEvent.click(screen.getByRole("tab", { name: "System & API" }));
    expect(await screen.findByText("v6")).toBeInTheDocument();
  });
});
