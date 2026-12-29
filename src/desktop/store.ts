import { create } from "zustand";
import { errorMessages } from "../shared/errors.ts";
import type { Application } from "./application.ts";
import { notify } from "./notifications.tsx";
import { parseSession, serializeSession, type DesktopSession } from "./session.ts";
import * as manager from "./window-manager.ts";

export const TASKBAR_HEIGHT = 58;
const SESSION_KEY = "mystery-os.desktop";
const SAVE_DELAY_MS = 200;

type DesktopState = DesktopSession & { applications: Application[]; area: manager.Size };

type DesktopActions = {
  open: (appId: string, details?: manager.WindowDetails) => void;
  /** Opens an application that has a single window, at a place inside it. */
  showIn: (appId: string, params: Record<string, string>) => void;
  setDetails: (id: string, details: manager.WindowDetails) => void;
  focus: (id: string) => void;
  unfocus: () => void;
  minimize: (id: string) => void;
  minimizeAll: () => void;
  toggleMaximize: (id: string) => void;
  close: (id: string) => void;
  move: (id: string, position: manager.Point) => void;
  setBounds: (id: string, bounds: manager.Bounds) => void;
  setDraft: (id: string, text: string) => void;
  clearDraft: (id: string) => void;
};

function withoutKey(record: Record<string, string>, key: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([other]) => other !== key));
}

function measureArea(): manager.Size {
  return { width: window.innerWidth, height: Math.max(0, window.innerHeight - TASKBAR_HEIGHT) };
}

export const useDesktop = create<DesktopState & DesktopActions>()((set) => ({
  ...manager.emptyWindowManager,
  drafts: {},
  applications: [],
  area: { width: 0, height: 0 },

  open: (appId, details) => {
    set((state) => {
      const application = state.applications.find((candidate) => candidate.id === appId);
      if (!application) return state;
      return manager.openWindow(state, application, state.area, crypto.randomUUID(), details);
    });
  },
  showIn: (appId, params) => {
    const { open, setDetails } = useDesktop.getState();
    open(appId, { params });
    const window = Object.values(useDesktop.getState().windows).find((one) => one.appId === appId);
    // One that was already open keeps its own place otherwise.
    if (window) setDetails(window.id, { params });
  },
  setDetails: (id, details) => {
    set((state) => manager.setWindowDetails(state, id, details));
  },
  focus: (id) => {
    set((state) => manager.focusWindow(state, id));
  },
  unfocus: () => {
    set((state) => manager.unfocusWindows(state));
  },
  minimize: (id) => {
    set((state) => manager.minimizeWindow(state, id));
  },
  minimizeAll: () => {
    set((state) => manager.minimizeAll(state));
  },
  toggleMaximize: (id) => {
    set((state) => manager.toggleMaximize(state, id, state.area));
  },
  close: (id) => {
    set((state) => ({
      ...manager.closeWindow(state, id),
      drafts: withoutKey(state.drafts, id),
    }));
  },
  move: (id, position) => {
    set((state) => manager.moveWindow(state, id, position, state.area));
  },
  setBounds: (id, bounds) => {
    set((state) => manager.setWindowBounds(state, id, bounds));
  },
  setDraft: (id, text) => {
    set((state) => ({ drafts: { ...state.drafts, [id]: text } }));
  },
  clearDraft: (id) => {
    set((state) => ({ drafts: withoutKey(state.drafts, id) }));
  },
}));

export function isAnyWindowVisible(state: manager.WindowManagerState): boolean {
  return Object.values(state.windows).some((window) => !window.isMinimized);
}

function fitWindows(): void {
  useDesktop.setState((state) => {
    const area = measureArea();
    const minSizeOf = (appId: string) =>
      state.applications.find((application) => application.id === appId)?.minSize ?? {
        width: 0,
        height: 0,
      };
    return { ...manager.fitToArea(state, area, minSizeOf), area };
  });
}

let declared: Application[] = [];

/** Larger text needs larger windows. The ones already open keep their size, if it is enough. */
export function setScale(scale: number): void {
  const grow = ({ width, height }: manager.Size) => ({
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  });
  useDesktop.setState({
    applications: declared.map((application) => ({
      ...application,
      defaultSize: grow(application.defaultSize),
      minSize: grow(application.minSize),
    })),
  });
  fitWindows();
}

function readSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function saveChanges(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hasWarned = false;

  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    try {
      localStorage.setItem(SESSION_KEY, serializeSession(useDesktop.getState()));
      hasWarned = false;
    } catch {
      if (hasWarned) return;
      hasWarned = true;
      notify(errorMessages.sessionNotSaved.title, errorMessages.sessionNotSaved.body);
    }
  };

  // Dragging changes state on every pointer move, so writes are grouped.
  useDesktop.subscribe(() => {
    timer ??= setTimeout(save, SAVE_DELAY_MS);
  });
  window.addEventListener("pagehide", () => {
    if (timer !== undefined) save();
  });
}

/** Restores the previous session. Call once, before the first render. */
export function startDesktop(applications: Application[]): void {
  declared = applications;
  const knownIds = new Set(applications.map((application) => application.id));
  useDesktop.setState({ applications, ...parseSession(readSession(), knownIds) });
  fitWindows();
  window.addEventListener("resize", fitWindows);
  saveChanges();
}
