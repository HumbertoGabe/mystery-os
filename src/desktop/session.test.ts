import { describe, expect, it } from "vitest";
import {
  changeCase,
  forgetCase,
  parseSession,
  serializeSession,
  type DesktopSession,
} from "./session.ts";
import { emptyWindowManager, openWindow, toggleMaximize } from "./window-manager.ts";

const area = { width: 1280, height: 672 };
const app = {
  id: "notes",
  title: "Notas",
  defaultSize: { width: 600, height: 400 },
  minSize: { width: 300, height: 200 },
  allowsMultiple: true,
};
const empty: DesktopSession = { ...emptyWindowManager, drafts: {}, parked: {} };
const known = new Set(["notes"]);

function sample(): DesktopSession {
  let state = openWindow(emptyWindowManager, app, area, "a");
  state = openWindow(state, app, area, "b");
  const windows = { ...toggleMaximize(state, "b", area), drafts: { a: "Olá\n\"ção\"" } };
  return { ...windows, parked: { other: windows } };
}

describe("changing cases", () => {
  const fixed = { ...app, id: "fixed" };
  const ids = (session: DesktopSession) => session.stack;
  const start = (): DesktopSession => ({
    ...openWindow(openWindow(emptyWindowManager, app, area, "a"), fixed, area, "f"),
    drafts: { a: "texto" },
    parked: {},
  });
  const stays = (appId: string) => appId === "fixed";

  it("puts away the windows of one and brings back those of the other", () => {
    const second = changeCase(start(), "one", "two", stays);
    expect(ids(second)).toEqual(["f"]);
    expect(second.drafts).toEqual({});
    expect(second.focusedId).toBe("f");
    const withOther = { ...second, ...openWindow(second, app, area, "b") };
    const back = changeCase(withOther, "two", "one", stays);
    expect(ids(back)).toEqual(["a", "f"]);
    expect(back.drafts).toEqual({ a: "texto" });
    expect(ids(changeCase(back, "one", "two", stays))).toEqual(["b", "f"]);
  });

  it("keeps what was open before the first case", () => {
    expect(changeCase(start(), null, "one", stays)).toEqual(start());
  });

  it("closes the windows of a case that was reset", () => {
    const parked = changeCase(start(), "one", "two", stays);
    expect(forgetCase(parked, "one", false, stays)).toEqual({ ...parked, parked: {} });
    expect(ids(forgetCase(start(), "one", true, stays))).toEqual(["f"]);
  });
});

describe("session", () => {
  it("survives a round trip", () => {
    expect(parseSession(serializeSession(sample()), known)).toEqual(sample());
  });

  it.each([null, "", "{", "[]", "null", '{"windows":{"a":{}}}'])(
    "starts empty instead of failing on %j",
    (text) => {
      expect(parseSession(text, known)).toEqual(empty);
    },
  );

  it("drops windows of applications that no longer exist, with their drafts", () => {
    expect(parseSession(serializeSession(sample()), new Set())).toEqual({
      ...empty,
      parked: { other: { ...emptyWindowManager, drafts: {} } },
    });
  });

  it("reads a session from before windows were kept by case", () => {
    const { parked, ...old } = sample();
    expect(Object.keys(parked)).toEqual(["other"]);
    expect(parseSession(JSON.stringify(old), known)).toEqual({ ...old, parked: {} });
  });

  it("repairs an order and a focus that do not match the windows", () => {
    const broken = { ...sample(), stack: ["ghost", "b", "b"], focusedId: "ghost" };
    const session = parseSession(serializeSession(broken), known);
    expect([...session.stack].sort()).toEqual(["a", "b"]);
    expect(session.focusedId).toBeNull();
  });
});
