import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applications } from "./applications/registry.ts";
import { startInvestigationClock } from "./case-engine/workspace.ts";
import { Desktop } from "./desktop/Desktop.tsx";
import { reportStorageFailure } from "./desktop/report-error.ts";
import { startDesktop } from "./desktop/store.ts";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

startDesktop(applications);
startInvestigationClock(reportStorageFailure);
createRoot(root).render(
  <StrictMode>
    <Desktop />
  </StrictMode>,
);
