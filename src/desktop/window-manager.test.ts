import { describe, expect, it } from "vitest";
import {
  closeWindow,
  emptyWindowManager,
  fitToArea,
  focusWindow,
  minimizeAll,
  minimizeWindow,
  moveSplit,
  moveWindow,
  openWindow,
  releaseWindow,
  resizeBounds,
  restoreWindow,
  setWindowBounds,
  setWindowDetails,
  snapTarget,
  snapWindow,
  TITLE_BAR_HEIGHT,
  toggleMaximize,
  unfocusWindows,
  type MinSizeOf,
  type WindowManagerState,
  type WindowRules,
} from "./window-manager.ts";

const area = { width: 1280, height: 672 };
const single: WindowRules = {
  id: "single",
  title: "Único",
  defaultSize: { width: 600, height: 400 },
  minSize: { width: 300, height: 200 },
  allowsMultiple: false,
};
const multiple: WindowRules = { ...single, id: "multiple", title: "Vários", allowsMultiple: true };

function withWindows(...ids: string[]): WindowManagerState {
  return ids.reduce((state, id) => openWindow(state, multiple, area, id), emptyWindowManager);
}

function windowOf(state: WindowManagerState, id: string) {
  const found = state.windows[id];
  if (!found) throw new Error(`missing window ${id}`);
  return found;
}

describe("openWindow", () => {
  it("opens focused, on top, at the default size and inside the area", () => {
    const state = withWindows("a", "b");
    expect(state.stack).toEqual(["a", "b"]);
    expect(state.focusedId).toBe("b");
    expect(windowOf(state, "b").bounds).toMatchObject({ width: 600, height: 400 });
    expect(windowOf(state, "a").bounds).not.toEqual(windowOf(state, "b").bounds);
  });

  it("focuses and unminimizes the existing window of a single-window application", () => {
    let state = openWindow(emptyWindowManager, single, area, "a");
    state = openWindow(state, multiple, area, "b");
    state = minimizeWindow(state, "a");
    state = openWindow(state, single, area, "c");
    expect(Object.keys(state.windows)).toEqual(["a", "b"]);
    expect(state.focusedId).toBe("a");
    expect(windowOf(state, "a").isMinimized).toBe(false);
  });

  it("numbers titles and reuses a number that was freed", () => {
    let state = withWindows("a", "b", "c");
    expect(["a", "b", "c"].map((id) => windowOf(state, id).title)).toEqual([
      "Vários",
      "Vários (2)",
      "Vários (3)",
    ]);
    state = openWindow(closeWindow(state, "b"), multiple, area, "d");
    expect(windowOf(state, "d").title).toBe("Vários (2)");
  });

  it("opens windows beside the shelves, as far as they fit", () => {
    const wide = { width: 1920, height: 1000 };
    let state = emptyWindowManager;
    for (const id of ["a", "b", "c"]) state = openWindow(state, multiple, wide, id);
    for (const { bounds } of Object.values(state.windows)) {
      expect(bounds.x).toBeGreaterThanOrEqual(380);
    }
    const { width } = windowOf(state, "a").bounds;
    const narrow = openWindow(emptyWindowManager, multiple, { ...wide, width: width + 200 }, "a");
    expect(windowOf(narrow, "a").bounds.x).toBe(200);
  });

  it("keeps every window inside the area, however many are open", () => {
    const state = withWindows(...Array.from({ length: 60 }, (_, index) => `w${String(index)}`));
    for (const { bounds } of Object.values(state.windows)) {
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(area.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(area.height);
    }
  });
});

it("returns to the last window of an application that reuses it, unless asked for an item", () => {
  const app = {
    id: "notes",
    title: "Notas",
    defaultSize: { width: 300, height: 200 },
    minSize: { width: 100, height: 100 },
    allowsMultiple: true,
    reusesWindow: true,
  };
  const size = { width: 1280, height: 672 };
  let state = openWindow(emptyWindowManager, app, size, "a", { params: { fileId: "1" } });
  state = openWindow(state, app, size, "b", { params: { fileId: "2" } });
  state = focusWindow(state, "a");
  expect(openWindow(state, app, size, "c").focusedId).toBe("a");
  expect(openWindow(state, app, size, "c", { params: { fileId: "3" } }).focusedId).toBe("c");
});

describe("window details", () => {
  it("opens the same item once, even if the window gained other details", () => {
    let state = openWindow(emptyWindowManager, multiple, area, "a", {
      title: "nota.txt",
      params: { fileId: "f1" },
    });
    state = setWindowDetails(state, "a", { params: { fileId: "f1", view: "grid" } });
    state = openWindow(state, multiple, area, "b", { params: { fileId: "f2" } });
    state = openWindow(state, multiple, area, "c", { params: { fileId: "f1" } });
    expect(Object.keys(state.windows)).toEqual(["a", "b"]);
    expect(state.focusedId).toBe("a");
    expect(windowOf(state, "a").title).toBe("nota.txt");
  });

  it("changes title and parameters, keeping titles distinct", () => {
    let state = withWindows("a", "b");
    state = setWindowDetails(state, "a", { title: "x" });
    state = setWindowDetails(state, "b", { title: "x", params: { fileId: "f1" } });
    expect(windowOf(state, "b")).toMatchObject({ title: "x (2)", params: { fileId: "f1" } });
    expect(setWindowDetails(state, "b", { title: "x" })).toBe(state);
    expect(setWindowDetails(state, "ghost", { title: "x" })).toBe(state);
  });
});

describe("focus", () => {
  it("raises the focused window", () => {
    const state = focusWindow(withWindows("a", "b", "c"), "a");
    expect(state.stack).toEqual(["b", "c", "a"]);
    expect(state.focusedId).toBe("a");
  });

  it("returns the same state when nothing changes", () => {
    const state = withWindows("a", "b");
    expect(focusWindow(state, "b")).toBe(state);
    expect(focusWindow(state, "missing")).toBe(state);
  });

  it("passes to the next visible window after minimizing or closing", () => {
    const state = minimizeWindow(withWindows("a", "b", "c"), "b");
    expect(state.focusedId).toBe("c");
    expect(minimizeWindow(state, "c").focusedId).toBe("a");
    expect(closeWindow(state, "c").focusedId).toBe("a");
  });

  it("is empty when no window is visible", () => {
    expect(minimizeAll(withWindows("a", "b")).focusedId).toBeNull();
    expect(closeWindow(withWindows("a"), "a")).toEqual(emptyWindowManager);
  });

  it("can be cleared without touching the order", () => {
    const state = unfocusWindows(withWindows("a", "b"));
    expect(state.focusedId).toBeNull();
    expect(state.stack).toEqual(["a", "b"]);
  });
});

describe("maximize and restore", () => {
  it("fills the area and returns to the exact previous bounds", () => {
    const before = moveWindow(withWindows("a"), "a", { x: 37, y: 91 }, area);
    const maximized = toggleMaximize(before, "a", area);
    expect(windowOf(maximized, "a").bounds).toEqual({ x: 0, y: 0, ...area });
    expect(toggleMaximize(maximized, "a", area)).toEqual(before);
  });

  it("remembers that a minimized window was maximized", () => {
    const before = moveWindow(withWindows("a"), "a", { x: 37, y: 91 }, area);
    let state = minimizeWindow(toggleMaximize(before, "a", area), "a");
    state = focusWindow(state, "a");
    expect(windowOf(state, "a").mode).toBe("maximized");
    expect(windowOf(state, "a").bounds).toEqual({ x: 0, y: 0, ...area });
    expect(toggleMaximize(state, "a", area)).toEqual(before);
  });

  it("does not move or resize a maximized window", () => {
    const state = toggleMaximize(withWindows("a"), "a", area);
    expect(moveWindow(state, "a", { x: 50, y: 50 }, area)).toBe(state);
    expect(setWindowBounds(state, "a", { x: 1, y: 1, width: 400, height: 300 })).toBe(state);
  });
});

describe("split screen", () => {
  const minSizeOf: MinSizeOf = () => single.minSize;
  const wide = (appId: string) =>
    appId === "single" ? { width: 760, height: 200 } : single.minSize;
  const half = { y: 0, width: 640, height: 672 };
  const snap = (state: WindowManagerState, id: string, side: "left" | "right", min = minSizeOf) =>
    snapWindow(state, id, side, area, min);

  it("puts two windows side by side, and restores each one where it was", () => {
    const before = withWindows("a", "b");
    const both = snap(snap(before, "a", "left"), "b", "right");
    expect(windowOf(both, "a").bounds).toEqual({ x: 0, ...half });
    expect(windowOf(both, "b").bounds).toEqual({ x: 640, ...half });
    const changed = snap(both, "a", "right");
    const back = restoreWindow(restoreWindow(changed, "a", area), "b", area);
    expect(back.windows).toEqual(before.windows);
  });

  it("goes to full screen and back to where it was before", () => {
    const before = withWindows("a");
    const full = toggleMaximize(snap(before, "a", "left"), "a", area);
    expect(windowOf(full, "a").bounds).toEqual({ x: 0, y: 0, ...area });
    expect(toggleMaximize(full, "a", area).windows).toEqual(before.windows);
  });

  it("gives more room to a window that needs more than half", () => {
    const state = openWindow(withWindows("a"), single, area, "s");
    const both = snap(snap(state, "a", "right", wide), "s", "left", wide);
    expect(windowOf(both, "s").bounds).toMatchObject({ x: 0, width: 760 });
    expect(windowOf(both, "a").bounds).toMatchObject({ x: 760, width: 520 });
  });

  it("overlaps instead of leaving the screen when both do not fit", () => {
    const small = { width: 1000, height: 600 };
    const state = openWindow(withWindows("a"), single, small, "s");
    const min = (appId: string) => ({ width: appId === "single" ? 700 : 500, height: 200 });
    const both = snapWindow(snapWindow(state, "s", "left", small, min), "a", "right", small, min);
    expect(windowOf(both, "s").bounds).toMatchObject({ x: 0, width: 700 });
    expect(windowOf(both, "a").bounds).toMatchObject({ x: 500, width: 500 });
  });

  it("moves the line between the two, as far as both fit", () => {
    const both = snap(snap(withWindows("a", "b"), "a", "left"), "b", "right");
    const moved = moveSplit(both, 800, area, minSizeOf);
    expect(windowOf(moved, "a").bounds).toMatchObject({ x: 0, width: 800 });
    expect(windowOf(moved, "b").bounds).toMatchObject({ x: 800, width: 480 });
    const far = moveSplit(both, 5000, area, minSizeOf);
    expect(windowOf(far, "b").bounds).toMatchObject({ x: 980, width: 300 });
    // The next pair starts from the middle again.
    const apart = restoreWindow(restoreWindow(far, "a", area), "b", area);
    expect(windowOf(snap(apart, "a", "left"), "a").bounds.width).toBe(640);
  });

  it("keeps the proportion when the browser changes size, and does not move by itself", () => {
    const both = snap(snap(withWindows("a", "b"), "a", "left"), "b", "right");
    const small = fitToArea(both, { width: 1000, height: 500 }, minSizeOf);
    expect(windowOf(small, "b").bounds).toEqual({ x: 500, y: 0, width: 500, height: 500 });
    expect(moveWindow(both, "a", { x: 50, y: 50 }, area)).toBe(both);
  });

  it("comes loose under the pointer when dragged", () => {
    const before = moveWindow(withWindows("a"), "a", { x: 100, y: 100 }, area);
    const snapped = snap(before, "a", "right");
    const loose = windowOf(releaseWindow(snapped, "a", { x: 960, y: 20 }), "a");
    expect(loose).toMatchObject({
      mode: "normal",
      bounds: { x: 660, y: 0, width: 600, height: 400 },
    });
    expect(loose.restoreBounds).toBeUndefined();
  });

  it.each([
    [{ x: 2, y: 300 }, "left"],
    [{ x: 1279, y: 0 }, "right"],
    [{ x: 600, y: 0 }, "maximized"],
    [{ x: 600, y: 300 }, null],
  ])("knows what the edge at %j means", (point, expected) => {
    expect(snapTarget(point, area)).toBe(expected);
  });
});

describe("moveWindow", () => {
  it.each([
    ["top left", { x: -5000, y: -5000 }, { x: 0, y: 0 }],
    ["bottom right", { x: 5000, y: 5000 }, { x: 680, y: 672 - TITLE_BAR_HEIGHT }],
  ])("keeps the title bar inside the area at the %s", (_name, target, expected) => {
    const state = moveWindow(withWindows("a"), "a", target, area);
    expect(windowOf(state, "a").bounds).toMatchObject(expected);
  });
});

describe("resizeBounds", () => {
  const start = { x: 100, y: 100, width: 600, height: 400 };
  const min = single.minSize;

  it.each([
    ["se", { x: 50, y: 40 }, { x: 100, y: 100, width: 650, height: 440 }],
    ["nw", { x: 50, y: 40 }, { x: 150, y: 140, width: 550, height: 360 }],
    ["e", { x: 50, y: 40 }, { x: 100, y: 100, width: 650, height: 400 }],
    ["n", { x: 50, y: 40 }, { x: 100, y: 140, width: 600, height: 360 }],
  ] as const)("resizes from %s", (edge, delta, expected) => {
    expect(resizeBounds(start, edge, delta, min, area)).toEqual(expected);
  });

  it("stops at the minimum size without pushing the opposite edge", () => {
    expect(resizeBounds(start, "nw", { x: 5000, y: 5000 }, min, area)).toEqual({
      x: 400,
      y: 300,
      width: 300,
      height: 200,
    });
    expect(resizeBounds(start, "se", { x: -5000, y: -5000 }, min, area)).toEqual({
      x: 100,
      y: 100,
      width: 300,
      height: 200,
    });
  });

  it("stops at the edges of the area", () => {
    expect(resizeBounds(start, "nw", { x: -5000, y: -5000 }, min, area)).toEqual({
      x: 0,
      y: 0,
      width: 700,
      height: 500,
    });
    expect(resizeBounds(start, "se", { x: 5000, y: 5000 }, min, area)).toEqual({
      x: 100,
      y: 100,
      width: 1180,
      height: 572,
    });
  });

  it("does not jump when the window already hangs below the area", () => {
    const low = { ...start, y: 600 };
    expect(resizeBounds(low, "e", { x: 10, y: 0 }, min, area)).toEqual({ ...low, width: 610 });
    expect(resizeBounds(low, "s", { x: 0, y: 0 }, min, area)).toEqual(low);
  });
});

describe("fitToArea", () => {
  const minSizeOf = () => single.minSize;
  const small = { width: 900, height: 500 };

  it("brings title bars back after the browser shrinks", () => {
    const state = moveWindow(withWindows("a"), "a", { x: 680, y: 630 }, area);
    const { bounds } = windowOf(fitToArea(state, small, minSizeOf), "a");
    expect(bounds).toEqual({ x: 300, y: 500 - TITLE_BAR_HEIGHT, width: 600, height: 400 });
  });

  it("keeps maximized windows filling the area and their previous bounds intact", () => {
    const before = moveWindow(withWindows("a"), "a", { x: 680, y: 200 }, area);
    let state = fitToArea(toggleMaximize(before, "a", area), small, minSizeOf);
    expect(windowOf(state, "a").bounds).toEqual({ x: 0, y: 0, ...small });
    state = fitToArea(state, area, minSizeOf);
    expect(toggleMaximize(state, "a", area)).toEqual(before);
  });

  it("restores inside the area if the browser shrank while maximized", () => {
    const before = moveWindow(withWindows("a"), "a", { x: 680, y: 630 }, area);
    const state = fitToArea(toggleMaximize(before, "a", area), small, minSizeOf);
    expect(windowOf(toggleMaximize(state, "a", small), "a").bounds).toMatchObject({
      x: 300,
      y: 500 - TITLE_BAR_HEIGHT,
    });
  });

  it("shrinks a window larger than the area, never below its minimum", () => {
    const state = fitToArea(withWindows("a"), { width: 200, height: 300 }, minSizeOf);
    expect(windowOf(state, "a").bounds).toMatchObject({ x: 0, width: 300, height: 300 });
  });
});
