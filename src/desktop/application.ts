import type { ComponentType } from "react";
import type { Feature } from "../case-engine/cases.ts";
import type { IconProps } from "../shared/components/icons.tsx";
import type { WindowRules } from "./window-manager.ts";

export type ApplicationProps = { windowId: string };

/** Shown the first time a tool opens, and again from its help button. */
export type ToolHelp = { does: string; when: string; example: string };

/** What an application declares so the desktop can list, open and render it. */
export type Application = WindowRules & {
  icon: ComponentType<IconProps>;
  /** What the player gets from it, in a few words that start with a verb. */
  purpose: string;
  /** Other words that a player could use when looking for it. */
  words: string;
  component: ComponentType<ApplicationProps>;
  /**
   * Extensions it opens by default, lowercase and without the dot. An empty list means that it
   * accepts any file, but only when the player asks.
   */
  opens?: readonly string[];
  /** False for windows that only make sense for an item, such as properties. */
  isListed: boolean;
  /** Listed only while the open case has something for it. */
  needs?: Feature;
  /** Technical tools look like a screen, dark at any time of the day. */
  isTechnical?: boolean;
  help?: ToolHelp;
};

/** IDs that the desktop itself opens. */
export const applicationIds = {
  board: "board",
  cases: "cases",
  devices: "devices",
  mail: "mail",
  messages: "messages",
  evidence: "evidence",
  hints: "hints",
  explorer: "explorer",
  properties: "properties",
  report: "report",
  sheets: "sheets",
  interviews: "interviews",
  requests: "requests",
  browser: "browser",
  archive: "archive",
  map: "map",
  compare: "compare",
  traces: "traces",
  settings: "settings",
  viewer: "viewer",
  notepad: "notepad",
} as const;
