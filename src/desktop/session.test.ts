import { describe, expect, it } from "vitest";
import { parseSession, serializeSession, type DesktopSession } from "./session.ts";
import { emptyWindowManager, openWindow, toggleMaximize } from "./window-manager.ts";

const area = { width: 1280, height: 672 };
const app = {
  id: "notes",
  title: "Notas",
  defaultSize: { width: 600, height: 400 },
  minSize: { width: 300, height: 200 },
  allowsMultiple: true,
};
const empty: DesktopSession = { ...emptyWindowManager, drafts: {} };
const known = new Set(["notes"]);

function sample(): DesktopSession {
  let state = openWindow(emptyWindowManager, app, area, "a");
  state = openWindow(state, app, area, "b");
  return { ...toggleMaximize(state, "b", area), drafts: { a: "Olá\n\"ção\"" } };
}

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
    expect(parseSession(serializeSession(sample()), new Set())).toEqual(empty);
  });

  it("repairs an order and a focus that do not match the windows", () => {
    const broken = { ...sample(), stack: ["ghost", "b", "b"], focusedId: "ghost" };
    const session = parseSession(serializeSession(broken), known);
    expect([...session.stack].sort()).toEqual(["a", "b"]);
    expect(session.focusedId).toBeNull();
  });
});
