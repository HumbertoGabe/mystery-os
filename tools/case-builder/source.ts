import type { CodecStep } from "../../src/services/forensics/codecs.ts";
import type { FileFormat } from "../../src/services/forensics/signatures.ts";
import type {
  Briefing,
  CaseMap,
  Condition,
  Conversation,
  DeletedFile,
  Device,
  EndingBody,
  Hint,
  Interview,
  MailMessage,
  Manifest,
  Needs,
  OfficialRequest,
  Page,
  Person,
  Question,
  QuestionGroup,
  RecordTable,
  Rule,
  Sheet,
  SheetList,
} from "../../src/case-engine/schemas.ts";
import type { Answer, Normalization } from "../../src/services/crypto/canonical.ts";

/** What makes a lock belong to a person and to the story. */
export type LockStory = {
  /** Who closed it, from `people`. */
  owner: string;
  /** Where the password comes from, in the life of that person. */
  passwordFrom: "habit" | "date" | "nickname" | "pattern";
  /** Why somebody would protect this. */
  reason: string;
  /** The fact about a person that is inside. */
  reveals: string;
  /** What it does to what the player thought: a new question, or another meaning for a known fact. */
  then: { asks: string } | { rethinks: string };
};

/** Text, bytes, a ZIP archive or a protected file. They can be nested. */
export type SourceContent =
  | string
  | Uint8Array
  | { zip: Record<string, SourceContent> }
  | {
      /** `passwordFact` is the fact that tells the player the password. */
      lock: {
        id: string;
        password: string;
        normalization?: Normalization;
        passwordFact: string;
        /** The verifier demands it. It never goes into the package. */
        story?: LockStory;
      };
      name: string;
      content: SourceContent;
    };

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
  | (NodeBase & { content: SourceContent });

export type SourceVolume = {
  id: string;
  name: string;
  /** Default timestamp of everything inside. */
  time: string;
  children: SourceNode[];
};

/** An item of a device, or one that exists only after the player extracts or decrypts it. */
export type SourceItem =
  | string
  | { extractedFrom: SourceItem; path: string }
  | { decryptedFrom: SourceItem };

export type SourceQuestion = Pick<
  Question,
  "id" | "text" | "type" | "options" | "precision" | "timeZone" | "minimumEvidence"
> & {
  startsHidden?: boolean;
  /** Every spelling or alternative that counts as right. */
  accepted: Answer[];
  acceptedEvidence: SourceItem[];
};

export type SourceEnding = {
  id: string;
  /** In declared order. Every combination of the listed answers opens the ending. */
  when: { questionId: string; answers: Answer[] }[];
  /** What else it waits for. The first ending that opens is the one, so put these before the others. */
  needs?: Needs;
  body: EndingBody;
};

export type SourceDecision = {
  id: string;
  text: string;
  appearsWhen?: Condition;
} & (
  | { kind: "version"; options: { id: string; label: string }[] }
  /** Include it or leave it out: the options are INCLUDE and OMIT. */
  | { kind: "private" }
);
export const INCLUDE = "o-0001";
export const OMIT = "o-0002";

/** What a tool must return when the player examines the item. */
export type Proof =
  | { check: "textContains"; value: string }
  /** `field` is the technical name, such as DateTimeOriginal. */
  | { check: "metadata"; field: string; value: string }
  | { check: "hashDiffers"; reference: string }
  /** `format` is what the signature tool finds, such as "zip". */
  | { check: "signature"; format: FileFormat }
  /**
   * What the decoder returns contains the text. Without `input`, it decodes the whole item. With
   * it, only that excerpt, which must be written in the item. Write the bytes with `encodeSteps`.
   */
  | { check: "decodes"; steps: CodecStep[]; contains: string; input?: string }
  /** Only the blind playthrough can check it. */
  | { check: "visual"; note: string };

/** Never enters the package. */
export type Fact = {
  id: string;
  /** Question IDs. */
  requiredFor: string[];
  sources: { item: SourceItem; needsFacts: string[]; proof: Proof }[];
};

/** The answers are one option of each list, in the order of the lists. */
export type SourceSheet = Pick<Sheet, "id" | "title" | "itemId" | "focus"> & {
  startsHidden?: boolean;
  answers: string[];
  /** Facts that tell the player who it is. */
  needsFacts: string[];
};

export type SourceInterview = Omit<Interview, "startsHidden" | "confrontations"> & {
  startsHidden?: boolean;
  confrontations: (Omit<Interview["confrontations"][number], "accepts"> & {
    accepts: SourceItem[];
  })[];
};

export type SourceRequest = Omit<OfficialRequest, "startsHidden" | "accepts"> & {
  startsHidden?: boolean;
  accepts: SourceItem[];
};

/** Where the file was written over. */
export type LostPart = { lost: number };

export type SourceDeleted = Pick<DeletedFile, "id" | "deviceId" | "name" | "path" | "deletedAt"> & {
  /** From the start of the file to its end. */
  pieces: (SourceContent | LostPart)[];
  /** How the pieces are found, by position in `pieces`, without counting the lost parts. */
  order?: number[];
};

export type SourceTable = Omit<RecordTable, "startsHidden"> & { startsHidden?: boolean };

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
  facts: Fact[];
  questions: SourceQuestion[];
  sheets?: { lists: SheetList[]; sheets: SourceSheet[] };
  interviews?: SourceInterview[];
  requests?: SourceRequest[];
  /** What is heard in each sound of the case. Every one needs it. */
  transcripts?: { item: SourceItem; text: string }[];
  /** Where the case happens. */
  map?: CaseMap;
  /** What the player may recover. */
  deleted?: SourceDeleted[];
  /** The police archive and what the devices registered. */
  tables?: SourceTable[];
  /** The internet of the case. */
  pages?: Page[];
  /** Questions checked together before the report, two or three at a time. */
  groups?: QuestionGroup[];
  /** What the player decides in the report, and the endings answer to. */
  decisions?: SourceDecision[];
  endings: SourceEnding[];
  defaultEnding: EndingBody;
  /** What really happened, for who finishes or gives up. The verifier demands it. */
  resolution?: string;
  /** The parts of the truth, in order, each with the items that show it. */
  revelations?: { text: string; items: SourceItem[] }[];
};
