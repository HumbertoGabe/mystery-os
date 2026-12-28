import { expect, it } from "vitest";
import type { Mail } from "../../case-engine/communications.ts";
import { foldersOf, searchMail, threadsOf } from "./threads.ts";

const mail = (id: string, day: number, changes: Partial<Mail> = {}): Mail => ({
  id,
  deviceId: "dev-1",
  folder: "Entrada",
  threadId: id,
  from: "",
  to: [],
  cc: [],
  subject: "",
  body: "",
  sentAt: `2026-03-0${String(day)}T12:00:00Z`,
  isRead: true,
  isNew: false,
  attachments: [],
  ...changes,
});

it("groups a thread inside its folder, newest thread first", () => {
  const messages = [
    mail("a", 3, { threadId: "x" }),
    mail("b", 1, { threadId: "x" }),
    mail("c", 2, { threadId: "x", folder: "Enviados" }),
    mail("d", 4),
  ];
  expect(
    threadsOf(messages).map(({ folder, messages: own }) => [folder, own.map(({ id }) => id).join()]),
  ).toEqual([
    ["Entrada", "d"],
    ["Entrada", "b,a"],
    ["Enviados", "c"],
  ]);
  expect(foldersOf(messages)).toEqual(["Entrada", "Enviados"]);
});

it("searches people, subject and body, without case or accents", () => {
  const messages = [
    mail("a", 1, { body: "Encontro no PORTÃO" }),
    mail("b", 1, { cc: ["portao@teste.example"] }),
    mail("c", 1, { subject: "Outro" }),
  ];
  expect(searchMail(messages, " portao ").map(({ id }) => id)).toEqual(["a", "b"]);
});
