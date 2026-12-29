import { create } from "zustand";
import { errorMessages } from "../shared/errors.ts";
import { applicationIds, type Application } from "./application.ts";
import { notify } from "./notifications.tsx";
import {
  changeCase,
  forgetCase,
  parseSession,
  serializeSession,
  type DesktopSession,
} from "./session.ts";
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
  /** On one side of the screen, to share it with another window. */
  snap: (id: string, target: manager.Side | "maximized") => void;
  restore: (id: string) => void;
  /** Lets go of an edge, under the pointer. Returns where the window is now. */
  release: (id: string, pointer: manager.Point) => manager.Bounds | undefined;
  moveSplit: (x: number) => void;
  close: (id: string) => void;
  move: (id: string, position: manager.Point) => void;
  setBounds: (id: string, bounds: manager.Bounds) => void;
  setDraft: (id: string, text: string) => void;
  clearDraft: (id: string) => void;
  /** Each case has its own windows. `from` is null when no case was open. */
  changeCase: (from: string | null, to: string) => void;
  /** After a reset. */
  forgetCase: (caseId: string, isOpen: boolean) => void;
};

/** They are about the game, not about one case. */
const staysOpen = (appId: string) =>
  appId === applicationIds.cases || appId === applicationIds.settings;

function withoutKey(record: Record<string, string>, key: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([other]) => other !== key));
}

const minSizeOf =
  ({ applications }: DesktopState): manager.MinSizeOf =>
  (appId) =>
    applications.find(({ id }) => id === appId)?.minSize ?? { width: 0, height: 0 };

function measureArea(): manager.Size {
  return { width: window.innerWidth, height: Math.max(0, window.innerHeight - TASKBAR_HEIGHT) };
}

export const useDesktop = create<DesktopState & DesktopActions>()((set, get) => ({
  ...manager.emptyWindowManager,
  drafts: {},
  parked: {},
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
  snap: (id, target) => {
    set((state) => {
      if (target !== "maximized") {
        return manager.snapWindow(state, id, target, state.area, minSizeOf(state));
      }
      const isDone = state.windows[id]?.mode === "maximized";
      return isDone ? state : manager.toggleMaximize(state, id, state.area);
    });
  },
  restore: (id) => {
    set((state) => manager.restoreWindow(state, id, state.area));
  },
  release: (id, pointer) => {
    set((state) => manager.releaseWindow(state, id, pointer));
    return get().windows[id]?.bounds;
  },
  moveSplit: (x) => {
    set((state) => manager.moveSplit(state, x, state.area, minSizeOf(state)));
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
  changeCase: (from, to) => {
    set((state) => changeCase(state, from, to, staysOpen));
    // The browser may have changed size while the windows were away.
    fitWindows();
  },
  forgetCase: (caseId, isOpen) => {
    // A report outlives the reset, so its window does too.
    const stays = (appId: string) => staysOpen(appId) || appId === applicationIds.report;
    set((state) => forgetCase(state, caseId, isOpen, stays));
  },
}));

export function isAnyWindowVisible(state: manager.WindowManagerState): boolean {
  return Object.values(state.windows).some((window) => !window.isMinimized);
}

function fitWindows(): void {
  useDesktop.setState((state) => {
    const area = measureArea();
    return { ...manager.fitToArea(state, area, minSizeOf(state)), area };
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
