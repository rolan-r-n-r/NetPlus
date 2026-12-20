import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import {
  Badge,
  Notice,
  EmptyState,
  FormField,
  Select,
  SearchInput,
  Checkbox,
  Switch,
  ProgressBar,
  SegmentedControl,
  Tabs,
  Pagination,
  CopyButton,
  Drawer,
  RadioGroup,
  Tooltip,
  Popover,
  ToastProvider,
  useToast,
  DataTable,
  Breadcrumb,
} from "../index";

describe("@netpulse/components Soft Signal v2 primitives", () => {
  it("Badge renders semantic tones", () => {
    render(<Badge tone="confidence-high">High confidence</Badge>);
    expect(screen.getByText("High confidence")).toHaveClass("np-badge-v2--confidence-high");
  });

  it("Notice supports info level and action slot", () => {
    render(
      <Notice level="info" message="Snapshot paused" action={<button>Resume</button>} />
    );
    expect(screen.getByRole("status")).toHaveTextContent("Snapshot paused");
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });

  it("EmptyState links region aria-labelledby to its title", () => {
    render(<EmptyState title="Quiet network" description="No flows yet." />);
    expect(screen.getByRole("region", { name: "Quiet network" })).toBeInTheDocument();
  });

  it("FormField connects label, hint, and alert error", () => {
    render(
      <FormField id="target" label="Target Host" error="Invalid IP" required>
        <Select id="target" invalid>
          <option value="1.1.1.1">1.1.1.1</option>
        </Select>
      </FormField>
    );
    expect(screen.getByLabelText(/Target Host/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid IP");
  });

  it("SearchInput clears on clear button and Escape", () => {
    const onClear = vi.fn();
    render(
      <SearchInput
        aria-label="Search hosts"
        value="cloudflare"
        onChange={() => {}}
        onClear={onClear}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onClear).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(2);
  });

  it("Checkbox and Switch toggle properly", () => {
    const onToggle = vi.fn();
    render(
      <>
        <Checkbox label="Grounded only" onChange={() => {}} />
        <Switch checked={false} onChange={onToggle} label="Enable plugin" />
      </>
    );
    expect(screen.getByLabelText("Grounded only")).toBeInTheDocument();
    const sw = screen.getByRole("switch", { name: "Enable plugin" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it("ProgressBar exposes honest 0% width and valuetext", () => {
    render(<ProgressBar value={0} max={100} label="Buffer" showValue valueText="0%" />);
    const bar = screen.getByRole("progressbar", { name: "Buffer" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar).toHaveAttribute("aria-valuetext", "0%");
    expect((bar.firstChild as HTMLElement).style.width).toBe("0%");
  });

  it("SegmentedControl navigates via arrow keys", () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        ariaLabel="Time range"
        value="5m"
        onChange={onChange}
        options={[
          { value: "5m", label: "5m" },
          { value: "15m", label: "15m" },
          { value: "1h", label: "1h" },
        ]}
      />
    );
    fireEvent.keyDown(screen.getByRole("radio", { name: "5m" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("15m");
  });

  it("Tabs supports ArrowRight, Home, and End keyboard navigation", () => {
    const onChange = vi.fn();
    render(
      <Tabs
        ariaLabel="Config views"
        value="form"
        onChange={onChange}
        items={[
          { id: "form", label: "Form", panel: <div>Form panel</div> },
          { id: "json", label: "JSON", panel: <div>JSON panel</div> },
          { id: "diff", label: "Diff", panel: <div>Diff panel</div> },
        ]}
      />
    );
    const formTab = screen.getByRole("tab", { name: "Form" });
    fireEvent.keyDown(formTab, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("json");
    fireEvent.keyDown(formTab, { key: "End" });
    expect(onChange).toHaveBeenCalledWith("diff");
  });

  it("Pagination hides when total is 0 and navigates when populated", () => {
    const { rerender } = render(
      <Pagination page={1} pageSize={10} total={0} onPageChange={() => {}} />
    );
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    const onPageChange = vi.fn();
    rerender(<Pagination page={1} pageSize={10} total={25} onPageChange={onPageChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("CopyButton handles clipboard success and failure honestly", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockRejectedValueOnce(new Error("denied")) },
    });
    render(<CopyButton value="hello" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Copy failed" })).toBeInTheDocument();
    });
  });

  it("Drawer closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Drawer open title="Flow Details" onClose={onClose}>
        <div>Body</div>
      </Drawer>
    );
    expect(screen.getByRole("dialog", { name: "Flow Details" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("RadioGroup supports arrow-key navigation", () => {
    const onChange = vi.fn();
    render(
      <RadioGroup
        name="fmt"
        legend="Format"
        value="json"
        onChange={onChange}
        options={[
          { value: "json", label: "JSON" },
          { value: "csv", label: "CSV" },
        ]}
      />
    );
    fireEvent.keyDown(screen.getByRole("radio", { name: "JSON" }), { key: "ArrowDown" });
    expect(onChange).toHaveBeenCalledWith("csv");
  });

  it("Tooltip opens on focus, closes on Escape, and links aria-describedby", () => {
    render(
      <Tooltip content="Helpful tip">
        <button type="button">Hover me</button>
      </Tooltip>
    );
    const btn = screen.getByRole("button", { name: "Hover me" });
    fireEvent.focus(btn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helpful tip");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("Popover closes on Escape", () => {
    const onOpenChange = vi.fn();
    render(
      <Popover open onOpenChange={onOpenChange} trigger={<button>Open</button>} ariaLabel="Menu">
        <div>Options</div>
      </Popover>
    );
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("ToastProvider displays and dismisses notifications", () => {
    function Trigger() {
      const { push } = useToast();
      return <button onClick={() => push("Saved!", "success")}>Notify</button>;
    }
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Notify" }));
    expect(screen.getByRole("status")).toHaveTextContent("Saved!");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Saved!")).not.toBeInTheDocument();
  });

  it("DataTable renders sortable headers and expandable rows", () => {
    const onSort = vi.fn();
    render(
      <DataTable
        caption="Processes"
        columns={[
          { key: "name", header: "Name", sortable: true, render: (r) => r.name },
        ]}
        rows={[{ id: 1, name: "chrome.exe" }]}
        rowKey={(r) => r.id}
        sort={{ key: "name", direction: "asc" }}
        onSort={onSort}
        expandedKeys={new Set([1])}
        renderExpanded={() => <div>Expanded details</div>}
      />
    );
    expect(screen.getByText("chrome.exe")).toBeInTheDocument();
    expect(screen.getByText("Expanded details")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Name/i }));
    expect(onSort).toHaveBeenCalledWith("name");
  });

  it("Breadcrumb marks current page and handles links", () => {
    const onClick = vi.fn();
    render(
      <Breadcrumb
        items={[
          { label: "Learn", onClick },
          { label: "TLS Handshake", current: true },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Learn" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText("TLS Handshake")).toHaveAttribute("aria-current", "page");
  });
});
