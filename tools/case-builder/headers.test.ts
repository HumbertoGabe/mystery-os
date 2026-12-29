import { expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { withHeaders } from "./headers.ts";

it("gives headers to every message, or to none", () => {
  const [first, ...rest] = structuredClone(source.mail).map((mail) => {
    delete mail.headers;
    return mail;
  });
  if (!first) throw new Error();
  expect(withHeaders([first, ...rest]).some(({ headers }) => headers)).toBe(false);
  const own: [string, string][] = [["Received", "from elsewhere"]];
  const all = withHeaders([{ ...first, headers: own }, ...rest]);
  expect(all[0]?.headers).toEqual(own);
  for (const { headers, deviceId } of all) expect(headers !== undefined).toBe(deviceId !== "inbox");
  expect(all[1]?.headers).toContainEqual(["Return-Path", "<dois@teste.example>"]);
});
