import { expect, it } from "vitest";
import {
  createInvestigationClock,
  formatInvestigationTime,
  IDLE_LIMIT_MS,
} from "./investigation-clock.ts";

function setUp() {
  let time = 1000;
  const clock = createInvestigationClock(() => time);
  return {
    clock,
    wait: (ms: number) => {
      time += ms;
    },
  };
}

it("counts active time once", () => {
  const { clock, wait } = setUp();
  wait(700);
  expect(clock.take()).toBe(700);
  expect(clock.take()).toBe(0);
});

it("stops after five idle minutes and resumes with activity", () => {
  const { clock, wait } = setUp();
  wait(IDLE_LIMIT_MS + 60_000);
  clock.activity();
  wait(500);
  expect(clock.take()).toBe(IDLE_LIMIT_MS + 500);
});

it("keeps the idle limit across readings", () => {
  const { clock, wait } = setUp();
  let total = 0;
  for (let index = 0; index < 60; index += 1) {
    wait(10_000);
    total += clock.take();
  }
  expect(total).toBe(IDLE_LIMIT_MS);
});

it("does not count while hidden", () => {
  const { clock, wait } = setUp();
  wait(100);
  clock.setVisible(false);
  wait(5000);
  clock.setVisible(true);
  wait(200);
  expect(clock.take()).toBe(300);
});

it("formats hours, minutes and seconds", () => {
  expect(formatInvestigationTime(2_530_999)).toBe("T+00:42:10");
  expect(formatInvestigationTime(360_000_000)).toBe("T+100:00:00");
});
