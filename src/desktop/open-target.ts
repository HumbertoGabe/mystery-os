import { INBOX } from "../case-engine/schemas.ts";
import { communications } from "../case-engine/workspace.ts";
import type { NoticeTarget } from "../storage/database.ts";
import { applicationIds } from "./application.ts";
import { useDesktop } from "./store.ts";

/** Opens what a notice of the open case is about. */
export async function openTarget({ kind, id }: NoticeTarget): Promise<void> {
  const { showIn } = useDesktop.getState();
  if (kind === "device") showIn(applicationIds.devices, { device: id });
  if (kind === "question") showIn(applicationIds.report, { question: id });
  if (kind === "sheet") showIn(applicationIds.sheets, { sheet: id });
  if (kind === "interview") showIn(applicationIds.interviews, { interview: id });
  if (kind === "request") showIn(applicationIds.requests, { request: id });
  if (kind === "table") showIn(applicationIds.archive, { table: id });
  if (kind === "mail") {
    const mail = await communications.mail();
    const inbox = mail?.mailboxes.find((mailbox) => mailbox.id === INBOX);
    const message = inbox?.messages.find((one) => one.id === id);
    if (message) {
      const { folder, threadId: thread } = message;
      showIn(applicationIds.mail, { mailbox: INBOX, folder, thread });
    }
  }
}
