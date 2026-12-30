import { createInvestigationClock } from "../services/clock/investigation-clock.ts";
import { createInvestigation } from "../services/evidence/investigation.ts";
import { createTerminal, type Challenge } from "../services/terminal/terminal.ts";
import { createSearch } from "../services/search/search.ts";
import { database, vfs } from "../services/vfs/workspace.ts";
import { createBoards } from "./boards.ts";
import { createCases } from "./cases.ts";
import { createCommunications } from "./communications.ts";
import { createGuidance } from "./guidance.ts";
import { createHints } from "./hints.ts";
import { createMiniGames } from "./minigames.ts";
import { createInterviews } from "./interviews.ts";
import { createObjectives } from "./objectives.ts";
import { createReports } from "./reports.ts";
import { createRequests } from "./requests.ts";
import { createMaps } from "./map.ts";
import { createRecovery } from "./recovery.ts";
import { createTranscripts } from "./transcripts.ts";
import { createTables } from "./tables.ts";
import { createWeb } from "./web.ts";
import { createSheets } from "./sheets.ts";

// The services of the running game. Tests create their own.
const clock = createInvestigationClock(() => performance.now());
export const cases = createCases(database);
export const investigation = createInvestigation(database, vfs, clock);
export const communications = createCommunications(database);
export const search = createSearch(database, communications);
export const hints = createHints(database, clock);
export const guidance = createGuidance(database, hints);
export const boards = createBoards(database, clock);
export const miniGames = createMiniGames(database);
export const reports = createReports(database, clock);
export const objectives = createObjectives(database, reports, guidance);
export const interviews = createInterviews(database, clock);
export const requests = createRequests(database, clock);
export const web = createWeb(database);
export const maps = createMaps(database, clock);
export const transcripts = createTranscripts(database);
export const recovery = createRecovery(database);
export const tables = createTables(database);
export const sheets = createSheets(database, clock);

const SAVE_INTERVAL_MS = 10_000;

/** Measures the investigation time. Call once. `onError` gets failures to save it. */
export function startInvestigationClock(onError: (error: unknown) => void): void {
  const markActivity = () => {
    clock.activity();
  };
  for (const type of ["pointerdown", "pointermove", "keydown", "wheel"]) {
    window.addEventListener(type, markActivity, { passive: true, capture: true });
  }
  const save = () => {
    investigation.saveTime().catch(onError);
  };
  document.addEventListener("visibilitychange", () => {
    clock.setVisible(!document.hidden);
    if (document.hidden) save();
  });
  setInterval(save, SAVE_INTERVAL_MS);
}

/** Each window has its own folder and history. */
export const newTerminal = (challenge: Challenge) =>
  createTerminal({ vfs, investigation, challenge });
