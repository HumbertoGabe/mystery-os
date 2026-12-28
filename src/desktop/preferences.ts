import { create } from "zustand";
import {
  changePreferences,
  defaultPreferences,
  readPreferences,
  type Preferences,
} from "../services/settings/preferences.ts";
import { database } from "../services/vfs/workspace.ts";
import { reportStorageFailure } from "./report-error.ts";
import { setScale } from "./store.ts";

/** All light enough for dark text over them, and visible on the background. */
export const accentColors: Record<Preferences["accent"], { label: string; value: string }> = {
  blue: { label: "Azul", value: "#6ea8fe" },
  teal: { label: "Verde-água", value: "#5cc8c2" },
  violet: { label: "Violeta", value: "#b39dfa" },
  amber: { label: "Âmbar", value: "#e8b765" },
  rose: { label: "Rosa", value: "#f08bb0" },
};

export const usePreferences = create<Preferences>()(() => defaultPreferences);

function apply({ accent, scale }: Preferences): void {
  const { style } = document.documentElement;
  style.setProperty("--color-accent", accentColors[accent].value);
  // Every size in the interface is in rem, except the frame of the windows.
  style.fontSize = `${String(scale)}%`;
  setScale(scale / 100);
}

/** Call once, before the first render, so that the game does not change color while opening. */
export async function startPreferences(): Promise<void> {
  usePreferences.subscribe(apply);
  try {
    usePreferences.setState(await readPreferences(database));
  } catch (error) {
    reportStorageFailure(error);
  }
}

export function setPreferences(changes: Partial<Preferences>): void {
  usePreferences.setState(changes);
  changePreferences(database, changes).catch(reportStorageFailure);
}
