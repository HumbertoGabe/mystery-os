import { expect, it } from "vitest";
import { fireRules, type Deeds, type RuleState } from "./rules.ts";
import type { Condition, Rule } from "./schemas.ts";

const newState = (): RuleState => ({ firedRuleIds: [], flags: {} });
const nothing: Deeds = {
  opened: () => false,
  analyzed: () => false,
  unlocked: () => false,
  evidenceSaved: () => false,
  contradicted: () => false,
  reportFailed: () => false,
  identified: () => false,
  granted: () => false,
};
const rule = (id: string, when: Condition, name = id): Rule => ({
  id,
  when,
  then: [
    { type: "setFlag", name, value: true },
    { type: "notify", title: id, body: "" },
  ],
});
const flag = (name: string, value = true): Condition => ({ type: "flag", name, value });
const opened: Condition = { type: "opened", targetId: "f-1" };
const unlocked: Condition = { type: "unlocked", lockId: "lock-1" };
const titles = (rules: Rule[], state: RuleState, deeds: Deeds) =>
  fireRules(rules, state, deeds).map((action) => (action.type === "notify" ? action.title : ""));

it("fires each rule once, including those that another rule makes possible", () => {
  const rules = [rule("r-1", flag("r-2")), rule("r-2", opened)];
  const state = newState();
  expect(titles(rules, state, nothing)).toEqual([]);
  const deeds = { ...nothing, opened: (id: string) => id === "f-1" };
  expect(titles(rules, state, deeds)).toEqual(["r-2", "r-1"]);
  expect(titles(rules, state, deeds)).toEqual([]);
});

it("combines conditions, and treats an unset flag as false", () => {
  const deeds = { ...nothing, unlocked: () => true };
  const fires = (when: Condition) => titles([rule("r-1", when)], newState(), deeds).length === 1;
  expect(fires({ type: "all", of: [opened, unlocked] })).toBe(false);
  expect(fires({ type: "any", of: [opened, unlocked] })).toBe(true);
  expect(fires(flag("x", false))).toBe(true);
  expect(fires(flag("x"))).toBe(false);
});

it("ends when rules undo each other", () => {
  const rules = [rule("r-1", flag("x", false), "x"), rule("r-2", flag("x"), "y")];
  expect(titles(rules, newState(), nothing)).toEqual(["r-1", "r-2"]);
});
