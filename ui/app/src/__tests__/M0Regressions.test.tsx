import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { PluginConfigForm } from "../screens/Plugins/PluginConfigForm";
import { EvidenceList } from "../screens/Compare/EvidenceList";
import { EvidenceNavigationProvider } from "../context/EvidenceNavigationContext";
import type { PluginDescriptor } from "@netpulse/contract";

describe("M0 Security & Honesty Regressions", () => {
  it("PluginConfigForm toggles secret visibility reversibly and redacts secrets in Diff", () => {
    const plugin: PluginDescriptor = {
      name: "demo-plugin",
      plugin_type: "enrichment",
      capabilities: [],
      trust: "unreviewed",
      source: "builtin",
      target_contract: 6,
      compatible: true,
      enabled: false,
      disabled_reason: null,
      config_version: 1,
      config: { api_key: "super-secret-value-123", timeout_ms: 500 },
      config_schema: {
        type: "object",
        properties: {
          api_key: { type: "string", storage_class: "secret" },
          timeout_ms: { type: "integer" },
        },
      },
    };

    render(
      <PluginConfigForm
        plugin={plugin}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onReset={vi.fn().mockResolvedValue(undefined)}
        busy={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Configure Plugin/i }));

    // Initially masked
    const input = screen.getByLabelText(/api_key/i) as HTMLInputElement;
    expect(input.type).toBe("password");

    // Reveal secret — button MUST remain visible as "Mask Secret"
    fireEvent.click(screen.getByRole("button", { name: /Show Secret/i }));
    expect(input.type).toBe("text");
    const maskBtn = screen.getByRole("button", { name: /Mask Secret/i });
    expect(maskBtn).toBeInTheDocument();

    // Re-mask secret
    fireEvent.click(maskBtn);
    expect(input.type).toBe("password");
    expect(screen.getByRole("button", { name: /Show Secret/i })).toBeInTheDocument();

    // Diff view MUST redact secret value
    fireEvent.click(screen.getByRole("button", { name: /Show Diff/i }));
    expect(screen.getByText(/secrets redacted/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("super-secret-value-123");
    expect(document.body.textContent).toContain("••••••••");

    // Clearing numeric field must NOT produce NaN in Raw JSON
    const numInput = screen.getByLabelText(/timeout_ms/i) as HTMLInputElement;
    fireEvent.change(numInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Raw JSON/i }));
    const textarea = screen.getByLabelText(/Raw JSON configuration/i) as HTMLTextAreaElement;
    expect(textarea.value).not.toContain("NaN");
    expect(textarea.value).not.toContain("null");

    // Non-object JSON MUST be rejected
    fireEvent.change(textarea, { target: { value: "[1, 2, 3]" } });
    expect(screen.getByText(/must be a JSON object/i)).toBeInTheDocument();
  });

  it("Compare/EvidenceList does not create fake clickable links for plain evidence text", async () => {
    render(
      <EvidenceNavigationProvider>
        <EvidenceList evidence={["Latency decreased across CDN edge", "Observed in Session #42"]} />
      </EvidenceNavigationProvider>
    );

    // Plain sentence without ref ID should NOT be a clickable button
    const plain = screen.getByText("Latency decreased across CDN edge");
    expect(plain.closest("button")).toBeNull();

    // Explicit "Session #42" ref SHOULD be a real button
    const refBtn = screen.getByRole("button", { name: /Observed in Session #42/i });
    expect(refBtn).toBeInTheDocument();
    fireEvent.click(refBtn);
    await waitFor(() => {
      expect(refBtn).toBeInTheDocument();
    });
  });
});
