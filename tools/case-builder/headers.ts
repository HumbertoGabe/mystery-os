import type { MailMessage } from "../../src/case-engine/schemas.ts";
import { INBOX } from "../../src/case-engine/schemas.ts";

const addressOf = (person: string) => /<([^>]*)>/.exec(person)?.[1] ?? person;
const domainOf = (person: string) => addressOf(person).split("@")[1] ?? "local";

/** What an honest message has. The author writes the headers of the ones that lie. */
function honestHeaders({ from, to, cc, subject, sentAt }: MailMessage): [string, string][] {
  const sent = new Date(sentAt);
  const domain = domainOf(from);
  const arrived = new Date(sent.getTime() + 2000).toUTCString();
  const number = String(sent.getTime());
  return [
    ["Return-Path", `<${addressOf(from)}>`],
    ["Received", `from smtp.${domain} by mx.${domainOf(to[0] ?? from)}; ${arrived}`],
    ["Date", sent.toUTCString()],
    ["From", from],
    ["To", to.join(", ")],
    ...(cc.length > 0 ? [["Cc", cc.join(", ")] as [string, string]] : []),
    ["Subject", subject],
    ["Message-ID", `<${number}.${String(number.length + subject.length)}@${domain}>`],
  ];
}

/** When one has headers, all have. Otherwise the button would tell which one matters. */
export function withHeaders(mail: MailMessage[]): MailMessage[] {
  if (!mail.some(({ headers }) => headers)) return mail;
  return mail.map((one) =>
    one.headers || one.deviceId === INBOX ? one : { ...one, headers: honestHeaders(one) },
  );
}
