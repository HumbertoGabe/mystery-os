import { rowTitle, zoneOfTable } from "../../src/case-engine/places.ts";
import type { CaseSource, SourceContent, SourceItem, SourceNode } from "./source.ts";

function* filesOf(nodes: SourceNode[]): Generator<Extract<SourceNode, { content: SourceContent }>> {
  for (const node of nodes) {
    if ("children" in node) yield* filesOf(node.children);
    else yield node;
  }
}

const isLocked = (content: SourceContent | undefined) =>
  typeof content === "object" && !(content instanceof Uint8Array) && "lock" in content
    ? content
    : undefined;

function contentOf(source: CaseSource, item: SourceItem): SourceContent | undefined {
  if (typeof item === "string") {
    const roots = source.devices.flatMap(({ volumes }) => volumes.flatMap(({ children }) => children));
    const deleted = source.deleted?.find(({ id }) => id === item)?.pieces[0];
    if (deleted !== undefined && !(typeof deleted === "object" && "lost" in deleted)) return deleted;
    return [...filesOf(roots)].find(({ id }) => id === item)?.content;
  }
  if ("decryptedFrom" in item) return isLocked(contentOf(source, item.decryptedFrom))?.content;
  const archive = contentOf(source, item.extractedFrom);
  return typeof archive === "object" && !(archive instanceof Uint8Array) && "zip" in archive
    ? archive.zip[item.path]
    : undefined;
}

/** The item of a device that holds this one. */
export const originOf = (item: SourceItem): string =>
  typeof item === "string"
    ? item
    : originOf("path" in item ? item.extractedFrom : item.decryptedFrom);

/** What the player would call the item: a file name, a subject or the start of a message. */
export function nameItem(source: CaseSource, item: SourceItem): string {
  if (typeof item !== "string") {
    if ("path" in item) return item.path.split("/").at(-1) ?? item.path;
    return isLocked(contentOf(source, item.decryptedFrom))?.name ?? "";
  }
  const roots = source.devices.flatMap(({ volumes }) => volumes.flatMap(({ children }) => children));
  const file = [...filesOf(roots)].find(({ id }) => id === item);
  if (file) return file.name;
  const deleted = source.deleted?.find(({ id }) => id === item);
  if (deleted) return deleted.name;
  const mail = source.mail.find(({ id }) => id === item);
  if (mail) return mail.subject;
  const message = source.conversations.flatMap(({ messages }) => messages).find(({ id }) => id === item);
  if (message) return `${message.sender}: ${message.text.slice(0, 60)}`;
  for (const table of source.tables ?? []) {
    const row = table.rows.find(({ id }) => id === item);
    if (row) return rowTitle(table, row, zoneOfTable(source, table.deviceId));
  }
  const page = source.pages?.find(({ id }) => id === item);
  if (page) return page.title;
  for (const { name, topics, confrontations } of source.interviews ?? []) {
    const said = [...topics, ...confrontations].flatMap(({ statements }) => statements);
    const statement = said.find(({ id }) => id === item);
    if (statement) return `${name}: ${statement.text.slice(0, 60)}`;
  }
  return item;
}
