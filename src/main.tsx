import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applications } from "./applications/registry.ts";
import { Desktop } from "./desktop/Desktop.tsx";
import { startDesktop } from "./desktop/store.ts";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

startDesktop(applications);
createRoot(root).render(
  <StrictMode>
    <Desktop />
  </StrictMode>,
);
