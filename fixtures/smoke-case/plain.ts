import type { CaseSource } from "../../tools/case-builder/source.ts";

/** Without what a case may not have, for tests that remove the items it refers to. */
export function plain(source: CaseSource): CaseSource {
  const copy = structuredClone(source);
  for (const device of copy.devices) delete device.profile;
  delete copy.sheets;
  delete copy.interviews;
  delete copy.requests;
  delete copy.pages;
  delete copy.tables;
  delete copy.deleted;
  delete copy.map;
  delete copy.transcripts;
  delete copy.groups;
  delete copy.decisions;
  copy.endings = copy.endings.filter(({ needs }) => !needs);
  for (const { body } of copy.endings) delete body.passages;
  copy.rules = [];
  return copy;
}
