import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applications } from "./applications/registry.ts";
import { watchCaseFolder } from "./applications/cases/case-folder.ts";
import { cases, startInvestigationClock } from "./case-engine/workspace.ts";
import { remindOfBackup } from "./desktop/backup-reminder.ts";
import { Desktop } from "./desktop/Desktop.tsx";
import { reportStorageFailure } from "./desktop/report-error.ts";
import { startPreferences } from "./desktop/preferences.ts";
import { startDesktop } from "./desktop/store.ts";
import { watchErrors } from "./services/diagnostics/errors.ts";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

watchErrors();
startDesktop(applications);
await startPreferences();
await cases.mount().catch(reportStorageFailure);
startInvestigationClock(reportStorageFailure);
// Settings shows the answer.
void navigator.storage.persist();
void remindOfBackup();
watchCaseFolder();
createRoot(root).render(
  <StrictMode>
    <Desktop />
  </StrictMode>,
);
