import { expect, it } from "vitest";
import { PINNED, taskbarSlots } from "./taskbar-order.ts";

const window = (id: string, appId: string) => ({ id, appId });

it("keeps the pinned applications in place, open or not, and the other windows after them", () => {
  const slots = taskbarSlots([window("w1", "terminal"), window("w2", PINNED[1]), window("w3", "viewer")]);
  expect(slots.slice(0, PINNED.length).map(({ appId }) => appId)).toEqual([...PINNED]);
  expect(slots[0]?.windowId).toBeUndefined();
  expect(slots[1]?.windowId).toBe("w2");
  expect(slots.slice(PINNED.length)).toEqual([
    { appId: "terminal", windowId: "w1" },
    { appId: "viewer", windowId: "w3" },
  ]);
});
