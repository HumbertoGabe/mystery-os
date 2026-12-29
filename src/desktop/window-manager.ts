// Pure window logic. All coordinates are relative to the usable area,
// which is the browser viewport without the taskbar.

export const TITLE_BAR_HEIGHT = 48;
/** Beside the shelves of the desktop, so that its icons stay at hand. */
const CASCADE_START = { x: 380, y: 36 };
const CASCADE_STEP = 32;

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type Bounds = Point & Size;
export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export type WindowState = {
  id: string;
  appId: string;
  title: string;
  bounds: Bounds;
  restoreBounds?: Bounds;
  mode: "normal" | "maximized";
  isMinimized: boolean;
  params?: Record<string, string>;
};

export type WindowManagerState = {
  windows: Record<string, WindowState>;
  stack: string[];
  focusedId: string | null;
};

export type WindowRules = {
  id: string;
  title: string;
  defaultSize: Size;
  minSize: Size;
  allowsMultiple: boolean;
  /** Opened without an item, it returns to its last window instead of making another. */
  reusesWindow?: boolean;
};

export const emptyWindowManager: WindowManagerState = { windows: {}, stack: [], focusedId: null };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function fullArea(area: Size): Bounds {
  return { x: 0, y: 0, width: area.width, height: area.height };
}

function keepReachable(bounds: Bounds, area: Size): Bounds {
  return {
    ...bounds,
    x: clamp(bounds.x, 0, Math.max(0, area.width - bounds.width)),
    y: clamp(bounds.y, 0, Math.max(0, area.height - TITLE_BAR_HEIGHT)),
  };
}

function update(
  state: WindowManagerState,
  id: string,
  change: (window: WindowState) => WindowState,
): WindowManagerState {
  const window = state.windows[id];
  if (!window) return state;
  const next = change(window);
  return next === window ? state : { ...state, windows: { ...state.windows, [id]: next } };
}

function focusTopmost(state: WindowManagerState): WindowManagerState {
  const visible = state.stack.filter((id) => state.windows[id]?.isMinimized === false);
  return { ...state, focusedId: visible.at(-1) ?? null };
}

function uniqueTitle(state: WindowManagerState, title: string, ownId: string): string {
  const others = Object.values(state.windows).filter((window) => window.id !== ownId);
  const used = new Set(others.map((window) => window.title));
  if (!used.has(title)) return title;
  let number = 2;
  while (used.has(`${title} (${String(number)})`)) number += 1;
  return `${title} (${String(number)})`;
}

function cascade(count: number, start: number, room: number): number {
  const first = clamp(start, 0, Math.max(0, room));
  return first + ((count * CASCADE_STEP) % (Math.max(0, room - first) + 1));
}

export type WindowDetails = { title?: string; params?: Record<string, string> };

function shows(window: WindowState, params: Record<string, string>): boolean {
  return Object.entries(params).every(([key, value]) => window.params?.[key] === value);
}

export function openWindow(
  state: WindowManagerState,
  app: WindowRules,
  area: Size,
  id: string,
  { title = app.title, params }: WindowDetails = {},
): WindowManagerState {
  const existing = state.stack.findLast((windowId) => {
    const window = state.windows[windowId];
    if (window?.appId !== app.id) return false;
    if (!app.allowsMultiple) return true;
    return params ? shows(window, params) : app.reusesWindow === true;
  });
  if (existing !== undefined) return focusWindow(state, existing);

  const width = Math.max(app.minSize.width, Math.min(app.defaultSize.width, area.width));
  const height = Math.max(app.minSize.height, Math.min(app.defaultSize.height, area.height));
  const count = state.stack.length;
  const window: WindowState = {
    id,
    appId: app.id,
    title: uniqueTitle(state, title, id),
    bounds: {
      x: cascade(count, CASCADE_START.x, area.width - width),
      y: cascade(count, CASCADE_START.y, area.height - height),
      width,
      height,
    },
    mode: "normal",
    isMinimized: false,
    ...(params && { params }),
  };
  return {
    windows: { ...state.windows, [id]: window },
    stack: [...state.stack, id],
    focusedId: id,
  };
}

export function setWindowDetails(
  state: WindowManagerState,
  id: string,
  { title, params }: WindowDetails,
): WindowManagerState {
  return update(state, id, (window) => {
    const nextTitle = title === undefined ? window.title : uniqueTitle(state, title, id);
    if (nextTitle === window.title && params === undefined) return window;
    return { ...window, title: nextTitle, ...(params && { params }) };
  });
}

export function focusWindow(state: WindowManagerState, id: string): WindowManagerState {
  const window = state.windows[id];
  if (!window) return state;
  if (state.focusedId === id && state.stack.at(-1) === id && !window.isMinimized) return state;
  const shown = update(state, id, (current) => ({ ...current, isMinimized: false }));
  return { ...shown, stack: [...state.stack.filter((other) => other !== id), id], focusedId: id };
}

export function unfocusWindows(state: WindowManagerState): WindowManagerState {
  return state.focusedId === null ? state : { ...state, focusedId: null };
}

export function minimizeWindow(state: WindowManagerState, id: string): WindowManagerState {
  return focusTopmost(update(state, id, (window) => ({ ...window, isMinimized: true })));
}

export function minimizeAll(state: WindowManagerState): WindowManagerState {
  return state.stack.reduce(minimizeWindow, state);
}

export function closeWindow(state: WindowManagerState, id: string): WindowManagerState {
  return focusTopmost({
    ...state,
    windows: Object.fromEntries(Object.entries(state.windows).filter(([key]) => key !== id)),
    stack: state.stack.filter((other) => other !== id),
  });
}

export function toggleMaximize(
  state: WindowManagerState,
  id: string,
  area: Size,
): WindowManagerState {
  return update(state, id, (window) => {
    if (window.mode === "normal") {
      return {
        ...window,
        mode: "maximized",
        bounds: fullArea(area),
        restoreBounds: window.bounds,
      };
    }
    const { restoreBounds, ...rest } = window;
    return { ...rest, mode: "normal", bounds: keepReachable(restoreBounds ?? window.bounds, area) };
  });
}

export function moveWindow(
  state: WindowManagerState,
  id: string,
  position: Point,
  area: Size,
): WindowManagerState {
  return update(state, id, (window) =>
    window.mode === "maximized"
      ? window
      : { ...window, bounds: keepReachable({ ...window.bounds, ...position }, area) },
  );
}

export function setWindowBounds(
  state: WindowManagerState,
  id: string,
  bounds: Bounds,
): WindowManagerState {
  return update(state, id, (window) =>
    window.mode === "maximized" ? window : { ...window, bounds },
  );
}

/** Bounds after dragging one edge or corner by `delta`, measured from where the drag began. */
export function resizeBounds(
  start: Bounds,
  edge: Edge,
  delta: Point,
  minSize: Size,
  area: Size,
): Bounds {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (edge.includes("w")) left = clamp(left + delta.x, 0, right - minSize.width);
  if (edge.includes("e")) {
    right = clamp(right + delta.x, left + minSize.width, Math.max(area.width, right));
  }
  if (edge.includes("n")) {
    const lowest = Math.min(bottom - minSize.height, area.height - TITLE_BAR_HEIGHT);
    top = clamp(top + delta.y, 0, lowest);
  }
  if (edge.includes("s")) {
    bottom = clamp(bottom + delta.y, top + minSize.height, Math.max(area.height, bottom));
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Adapts every window to a new usable area, such as after a browser resize. */
export function fitToArea(
  state: WindowManagerState,
  area: Size,
  minSizeOf: (appId: string) => Size,
): WindowManagerState {
  return state.stack.reduce(
    (current, id) =>
      update(current, id, (window) => {
        if (window.mode === "maximized") return { ...window, bounds: fullArea(area) };
        const min = minSizeOf(window.appId);
        const size = {
          width: Math.max(min.width, Math.min(window.bounds.width, area.width)),
          height: Math.max(min.height, Math.min(window.bounds.height, area.height)),
        };
        return { ...window, bounds: keepReachable({ ...window.bounds, ...size }, area) };
      }),
    state,
  );
}
