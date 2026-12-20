import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import { describe, it, expect, afterEach } from "vitest";
import { App } from "../App";
import i18n from "../i18n";

afterEach(async () => {
  cleanup();
  window.history.replaceState(null, "", "#/");
  await act(async () => {
    await i18n.changeLanguage("en");
  });
});

describe("Navigation Labeling Alignment", () => {
  it("aligns rail button label and header indicator to 'Applications' in English", async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });

    render(<App />);

    // Find the navigation rail button for Applications
    const appsNavButton = screen.getByRole("button", { name: "Applications" });
    expect(appsNavButton).toBeInTheDocument();
    expect(appsNavButton).toHaveAttribute("title", "Applications");
    expect(appsNavButton).toHaveAttribute("data-label", "Applications");

    // Click navigation rail button to switch to applications screen
    fireEvent.click(appsNavButton);

    // Verify the header breadcrumb current item aligns with 'Applications'
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toHaveTextContent("Applications");
  });

  it("aligns rail button label and header indicator to 'Aplicaciones' in Spanish", async () => {
    await act(async () => {
      await i18n.changeLanguage("es");
    });

    render(<App />);

    // Find the navigation rail button for Aplicaciones in Spanish
    const appsNavButton = screen.getByRole("button", { name: "Aplicaciones" });
    expect(appsNavButton).toBeInTheDocument();
    expect(appsNavButton).toHaveAttribute("title", "Aplicaciones");
    expect(appsNavButton).toHaveAttribute("data-label", "Aplicaciones");

    // Click navigation rail button to switch to applications screen
    fireEvent.click(appsNavButton);

    // Verify the header breadcrumb current item aligns with 'Aplicaciones'
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toHaveTextContent("Aplicaciones");
  });
});
