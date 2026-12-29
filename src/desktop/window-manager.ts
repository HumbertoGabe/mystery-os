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

export type Side = "left" | "right";
/** By application. */
export type MinSizeOf = (appId: string) => Size;

export type WindowState = {
  id: string;
  appId: string;
  title: string;
  bounds: Bounds;
  restoreBounds?: Bounds;
  mode: "normal" | "maximized" | Side;
  isMinimized: boolean;
  params?: Record<string, string>;
};

export type WindowManagerState = {
  windows: Record<string, WindowState>;
  stack: string[];
  focusedId: string | null;
  /** Where the screen is divided between windows side by side, from 0 to 1. */
  split: number;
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

const HALF = 0.5;

export const emptyWindowManager: WindowManagerState = {
  windows: {},
  stack: [],
  focusedId: null,
  split: HALF,
};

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
    ...state,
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
    if (window.mode === "maximized") return restored(window, area);
    return {
      ...window,
      mode: "maximized",
      bounds: fullArea(area),
      restoreBounds: window.restoreBounds ?? window.bounds,
    };
  });
}

function restored({ restoreBounds, ...rest }: WindowState, area: Size): WindowState {
  return { ...rest, mode: "normal", bounds: keepReachable(restoreBounds ?? rest.bounds, area) };
}

/** Back to its own size and place, from the full screen or from one side of it. */
export function restoreWindow(
  state: WindowManagerState,
  id: string,
  area: Size,
): WindowManagerState {
  return update(state, id, (window) =>
    window.mode === "normal" ? window : restored(window, area),
  );
}

const isSnapped = ({ mode }: WindowState) => mode === "left" || mode === "right";

/** The one in sight on that side. */
function visibleOn(state: WindowManagerState, side: Side): WindowState | undefined {
  const id = state.stack.findLast(
    (one) => state.windows[one]?.mode === side && !state.windows[one].isMinimized,
  );
  return id === undefined ? undefined : state.windows[id];
}

/** Divides the area again. The windows in sight decide how far the line can go. */
function arrange(
  state: WindowManagerState,
  line: number,
  area: Size,
  minSizeOf: MinSizeOf,
): WindowManagerState {
  const minOn = (side: Side) => {
    const window = visibleOn(state, side);
    return window ? minSizeOf(window.appId).width : 0;
  };
  // When both do not fit, the right one covers a part of the left one.
  const x = Math.round(
    clamp(line, minOn("left"), Math.max(minOn("left"), area.width - minOn("right"))),
  );
  const place = (window: WindowState): WindowState => {
    if (!isSnapped(window)) return window;
    const min = minSizeOf(window.appId).width;
    const width = Math.max(min, window.mode === "left" ? x : area.width - x);
    const left = window.mode === "left" ? 0 : Math.max(0, area.width - width);
    return { ...window, bounds: { x: left, y: 0, width, height: area.height } };
  };
  return {
    ...state,
    split: area.width === 0 ? HALF : x / area.width,
    windows: Object.fromEntries(
      Object.entries(state.windows).map(([id, window]) => [id, place(window)]),
    ),
  };
}

export function snapWindow(
  state: WindowManagerState,
  id: string,
  side: Side,
  area: Size,
  minSizeOf: MinSizeOf,
): WindowManagerState {
  const partner = visibleOn(state, side === "left" ? "right" : "left");
  const hasPartner = partner !== undefined && partner.id !== id;
  const placed = update(state, id, (window) => ({
    ...window,
    mode: side,
    restoreBounds: window.restoreBounds ?? window.bounds,
  }));
  const raised = focusWindow(placed, id);
  return arrange(raised, (hasPartner ? state.split : HALF) * area.width, area, minSizeOf);
}

/** Moves the line between the windows side by side. */
export function moveSplit(
  state: WindowManagerState,
  x: number,
  area: Size,
  minSizeOf: MinSizeOf,
): WindowManagerState {
  return arrange(state, x, area, minSizeOf);
}

/** Dragging it away from an edge: its own size again, still under the pointer. */
export function releaseWindow(
  state: WindowManagerState,
  id: string,
  pointer: Point,
): WindowManagerState {
  return update(state, id, (window) => {
    const { restoreBounds, ...rest } = window;
    if (window.mode === "normal" || !restoreBounds) return window;
    const { x, y, width } = window.bounds;
    const place = (pointer.x - x) / width;
    return {
      ...rest,
      mode: "normal",
      bounds: { ...restoreBounds, x: pointer.x - restoreBounds.width * place, y },
    };
  });
}

const EDGE = 4;

/** What releasing a dragged window at this point does. Null away from the edges. */
export function snapTarget({ x, y }: Point, area: Size): Side | "maximized" | null {
  if (x < EDGE) return "left";
  if (x >= area.width - EDGE) return "right";
  return y < EDGE ? "maximized" : null;
}

export function moveWindow(
  state: WindowManagerState,
  id: string,
  position: Point,
  area: Size,
): WindowManagerState {
  return update(state, id, (window) =>
    window.mode !== "normal"
      ? window
      : { ...window, bounds: keepReachable({ ...window.bounds, ...position }, area) },
  );
}

export function setWindowBounds(
  state: WindowManagerState,
  id: string,
  bounds: Bounds,
): WindowManagerState {
  return update(state, id, (window) => (window.mode === "normal" ? { ...window, bounds } : window));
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
  minSizeOf: MinSizeOf,
): WindowManagerState {
  const fitted = state.stack.reduce(
    (current, id) =>
      update(current, id, (window) => {
        if (window.mode === "maximized") return { ...window, bounds: fullArea(area) };
        if (isSnapped(window)) return window;
        const min = minSizeOf(window.appId);
        const size = {
          width: Math.max(min.width, Math.min(window.bounds.width, area.width)),
          height: Math.max(min.height, Math.min(window.bounds.height, area.height)),
        };
        return { ...window, bounds: keepReachable({ ...window.bounds, ...size }, area) };
      }),
    state,
  );
  return arrange(fitted, state.split * area.width, area, minSizeOf);
}
