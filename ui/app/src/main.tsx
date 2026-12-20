import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./i18n";
// The single source of visual language — styles every np-* class.
import "@netpulse/design-system/styles.css";
import "@netpulse/design-system/components-v2.css";
import "@netpulse/design-system/shell-v2.css";
import "@netpulse/design-system/geo-context-v2.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("missing #root element");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
