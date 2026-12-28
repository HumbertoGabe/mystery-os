import type {
  Briefing,
  Conversation,
  Device,
  EndingBody,
  Hint,
  MailMessage,
  Manifest,
  Person,
  Rule,
} from "../../src/case-engine/schemas.ts";

type NodeBase = {
  id: string;
  name: string;
  /** Defaults to the time of the volume. */
  createdAt?: string;
  modifiedAt?: string;
  accessedAt?: string;
  isHidden?: boolean;
};

export type SourceNode =
  | (NodeBase & { children: SourceNode[] })
  | (NodeBase & { content: string | Uint8Array });

export type SourceVolume = {
  id: string;
  name: string;
  /** Default timestamp of everything inside. */
  time: string;
  children: SourceNode[];
};

/** What a case author writes. `source.ts` in the case folder exports one as default. */
export type CaseSource = {
  manifest: Omit<Manifest, "formatVersion" | "packing" | "kdfIterations">;
  briefing: Briefing;
  people: Person[];
  devices: (Omit<Device, "volumeIds"> & { volumes: SourceVolume[] })[];
  mail: MailMessage[];
  conversations: Conversation[];
  rules: Rule[];
  hints: Hint[];
  defaultEnding: EndingBody;
};
