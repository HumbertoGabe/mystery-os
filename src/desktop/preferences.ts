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

type Accent = { label: string } & Record<Preferences["theme"], string>;

/** One for dark surfaces, under dark text, and one for light surfaces and paper, under white text. */
export const accentColors: Record<Preferences["accent"], Accent> = {
  lamp: { label: "Da sala", night: "#e0b878", morning: "#2f5d54" },
  green: { label: "Verde", night: "#a9cfb2", morning: "#3b5e2e" },
  sky: { label: "Azul", night: "#9cc7dc", morning: "#2c5878" },
  lilac: { label: "Lilás", night: "#c9b6e8", morning: "#5c4580" },
  rose: { label: "Rosa", night: "#edabb4", morning: "#8e3542" },
};

export const usePreferences = create<Preferences>()(() => defaultPreferences);

function apply({ theme, accent, scale }: Preferences): void {
  const { style, dataset } = document.documentElement;
  dataset.theme = theme;
  style.setProperty("--accent-on-dark", accentColors[accent].night);
  style.setProperty("--accent-on-light", accentColors[accent].morning);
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
