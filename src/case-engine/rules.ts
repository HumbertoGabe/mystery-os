import type { Action, Condition, Rule, ToolId } from "./schemas.ts";

export type RuleState = { firedRuleIds: string[]; flags: Record<string, boolean> };

/** What the player did so far. */
export type Deeds = {
  opened(itemId: string): boolean;
  analyzed(itemId: string, tool: ToolId): boolean;
  unlocked(lockId: string): boolean;
  evidenceSaved(itemId: string): boolean;
  contradicted(one: string, other: string): boolean;
  reportFailed(times: number): boolean;
  identified(count: number): boolean;
  granted(requestId: string): boolean;
};

export function holds(condition: Condition, flags: RuleState["flags"], deeds: Deeds): boolean {
  switch (condition.type) {
    case "opened":
      return deeds.opened(condition.targetId);
    case "analyzed":
      return deeds.analyzed(condition.targetId, condition.tool);
    case "unlocked":
      return deeds.unlocked(condition.lockId);
    case "evidenceSaved":
      return deeds.evidenceSaved(condition.targetId);
    case "contradiction":
      return deeds.contradicted(...condition.targetIds);
    case "reportFailed":
      return deeds.reportFailed(condition.times);
    case "identified":
      return deeds.identified(condition.count);
    case "requestGranted":
      return deeds.granted(condition.requestId);
    case "flag":
      return (flags[condition.name] ?? false) === condition.value;
    case "all":
      return condition.of.every((part) => holds(part, flags, deeds));
    case "any":
      return condition.of.some((part) => holds(part, flags, deeds));
  }
}

/**
 * Fires rules in file order until none can, each at most once per case. Updates `state` and
 * returns what must happen. The verifier uses it too, so both agree on what a case does.
 */
export function fireRules(rules: Rule[], state: RuleState, deeds: Deeds): Action[] {
  const actions: Action[] = [];
  for (;;) {
    const next = rules.find(
      ({ id, when }) => !state.firedRuleIds.includes(id) && holds(when, state.flags, deeds),
    );
    if (!next) return actions;
    state.firedRuleIds.push(next.id);
    for (const action of next.then) {
      if (action.type === "setFlag") state.flags[action.name] = action.value;
      else actions.push(action);
    }
  }
}
