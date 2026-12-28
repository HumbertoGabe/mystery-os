import type { Mail } from "../../case-engine/communications.ts";
import { foldText } from "../../services/vfs/names.ts";

/** The messages of one thread that are in the same folder, oldest first. */
export type Thread = {
  id: string;
  folder: string;
  messages: [Mail, ...Mail[]];
  latest: Mail;
};

/** In the order they first appear. */
export function foldersOf(messages: Mail[]): string[] {
  return [...new Set(messages.map(({ folder }) => folder))];
}

/** Newest first. */
export function threadsOf(messages: Mail[]): Thread[] {
  const threads = new Map<string, Thread>();
  const sorted = [...messages].sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  for (const message of sorted) {
    const { folder, threadId } = message;
    const key = JSON.stringify([folder, threadId]);
    const thread = threads.get(key);
    if (thread) {
      thread.messages.push(message);
      thread.latest = message;
    } else {
      threads.set(key, { id: threadId, folder, messages: [message], latest: message });
    }
  }
  return [...threads.values()].sort((a, b) => b.latest.sentAt.localeCompare(a.latest.sentAt));
}

export function searchMail(messages: Mail[], text: string): Mail[] {
  const wanted = foldText(text.trim());
  return messages.filter(({ from, to, cc, subject, body, attachments }) =>
    foldText(
      [from, ...to, ...cc, subject, body, ...attachments.map(({ name }) => name)].join("\n"),
    ).includes(wanted),
  );
}
