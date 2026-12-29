import { z } from "zod";

// One schema per type of blueprint 12.6. Unknown fields are always rejected.

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const time = z.iso.datetime();
const base64 = z.base64();
const timeZone = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
});

export const manifestSchema = z.strictObject({
  formatVersion: z.literal(1),
  id,
  version: z.string().min(1).max(32),
  title: z.string().min(1).max(120),
  summary: z.string().max(1000),
  estimatedMinutes: z.int().positive(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  packing: z.strictObject({ key: base64.length(44), iv: base64.length(16) }),
  kdfIterations: z.int().min(1).max(10_000_000),
});

export const briefingSchema = z.strictObject({ body: z.string(), startsAt: time, timeZone });

export const personSchema = z.strictObject({ id, name: z.string(), description: z.string() });

const gigabytes = z.number().min(0);

/** How the owner left it. Nothing here is a clue on its own. */
export const deviceProfileSchema = z.strictObject({
  owner: z.string().min(1),
  /** Invented brands only. */
  model: z.string().min(1),
  system: z.string().min(1),
  /** A picture that is on the device. */
  wallpaper: id.exactOptional(),
  /** Behind the icons when there is no picture, from the top to the bottom. */
  colors: z
    .tuple([z.string().regex(/^#[0-9a-f]{6}$/i), z.string().regex(/^#[0-9a-f]{6}$/i)])
    .exactOptional(),
  capacityGb: gigabytes.positive(),
  /** Everything that is not an application, such as photos. */
  storage: z.array(z.strictObject({ label: z.string().min(1), gb: gigabytes })).max(6),
  /** What the owner installed. */
  apps: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        about: z.string().min(1),
        gb: gigabytes,
        lastUsedAt: time.exactOptional(),
      }),
    )
    .max(24),
});

export const deviceSchema = z.strictObject({
  id,
  name: z.string().min(1),
  kind: z.enum(["laptop", "phone", "usb"]),
  timeZone,
  volumeIds: z.array(id).min(1),
  isInitial: z.boolean(),
  profile: deviceProfileSchema.exactOptional(),
});

const volumeRecordSchema = z.strictObject({ id, name: z.string().min(1), rootId: id });

const entryRecord = {
  id,
  volumeId: id,
  parentId: id.nullable(),
  name: z.string(),
  createdAt: time,
  modifiedAt: time,
  accessedAt: time.exactOptional(),
  isHidden: z.boolean(),
};

const entryRecordSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...entryRecord, kind: z.literal("directory") }),
  z.strictObject({ ...entryRecord, kind: z.literal("file"), size: z.int().min(0), blobId: id }),
]);

export const devicesSchema = z.strictObject({
  devices: z.array(deviceSchema).min(1),
  volumes: z.array(volumeRecordSchema).min(1),
  entries: z.array(entryRecordSchema).max(2000),
});

/** Where the pages are from, in the place of a device. */
export const WEB = "web";
export const ARCHIVE = "archive";

/** Used as `deviceId` by messages to the investigator, which a rule delivers. */
export const INBOX = "inbox";

export const mailMessageSchema = z.strictObject({
  id,
  deviceId: id,
  folder: z.string().min(1),
  threadId: id,
  from: z.string(),
  to: z.array(z.string()),
  cc: z.array(z.string()),
  subject: z.string(),
  body: z.string(),
  sentAt: time,
  isRead: z.boolean(),
  /** Every line of the technical header, from the top. */
  headers: z
    .array(z.tuple([z.string().min(1), z.string()]))
    .max(40)
    .exactOptional(),
  attachmentIds: z.array(id),
});

export const conversationSchema = z.strictObject({
  id,
  deviceId: id,
  /** Repeated by the same conversation on another device, whose messages may differ. */
  sharedId: id.exactOptional(),
  title: z.string(),
  participants: z.array(z.string()),
  messages: z.array(
    z.strictObject({
      id,
      sender: z.string(),
      sentAt: time,
      text: z.string(),
      attachmentIds: z.array(id),
    }),
  ),
});

export const toolIdSchema = z.enum([
  "hash",
  "hex",
  "signature",
  "strings",
  "metadata",
  "decoder",
  "compare",
]);

const flag = { name: id, value: z.boolean() };

export type Condition =
  | { type: "opened"; targetId: string }
  | { type: "analyzed"; targetId: string; tool: z.infer<typeof toolIdSchema> }
  | { type: "unlocked"; lockId: string }
  | { type: "evidenceSaved"; targetId: string }
  /** The player said on the board that these two do not fit together, in any order. */
  | { type: "contradiction"; targetIds: [string, string] }
  /** The report was delivered at least so many times without being confirmed. */
  | { type: "reportFailed"; times: number }
  /** The game confirmed at least so many sheets. */
  | { type: "identified"; count: number }
  | { type: "requestGranted"; requestId: string }
  | { type: "flag"; name: string; value: boolean }
  | { type: "all"; of: Condition[] }
  | { type: "any"; of: Condition[] };

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("opened"), targetId: id }),
    z.strictObject({ type: z.literal("analyzed"), targetId: id, tool: toolIdSchema }),
    z.strictObject({ type: z.literal("unlocked"), lockId: id }),
    z.strictObject({ type: z.literal("evidenceSaved"), targetId: id }),
    z.strictObject({ type: z.literal("contradiction"), targetIds: z.tuple([id, id]) }),
    z.strictObject({ type: z.literal("reportFailed"), times: z.int().positive() }),
    z.strictObject({ type: z.literal("identified"), count: z.int().positive() }),
    z.strictObject({ type: z.literal("requestGranted"), requestId: id }),
    z.strictObject({ type: z.literal("flag"), ...flag }),
    z.strictObject({ type: z.literal("all"), of: z.array(conditionSchema).min(1) }),
    z.strictObject({ type: z.literal("any"), of: z.array(conditionSchema).min(1) }),
  ]),
);

export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("notify"), title: z.string(), body: z.string() }),
  z.strictObject({ type: z.literal("setFlag"), ...flag }),
  z.strictObject({ type: z.literal("addDevice"), deviceId: id }),
  z.strictObject({ type: z.literal("revealQuestion"), questionId: id }),
  z.strictObject({ type: z.literal("deliverToInbox"), messageId: id }),
  z.strictObject({ type: z.literal("revealSheet"), sheetId: id }),
  z.strictObject({ type: z.literal("revealInterview"), interviewId: id }),
  z.strictObject({ type: z.literal("revealRequest"), requestId: id }),
  z.strictObject({ type: z.literal("revealTable"), tableId: id }),
]);

export const ruleSchema = z.strictObject({
  id,
  when: conditionSchema,
  then: z.array(actionSchema).min(1),
});

export const hintSchema = z.strictObject({
  factId: id,
  questionId: id,
  order: z.int(),
  needsFacts: z.array(id),
  reachedWhen: conditionSchema,
  texts: z.tuple([z.string(), z.string(), z.string()]),
});

export const questionSchema = z.strictObject({
  id,
  text: z.string().min(1),
  type: z.enum(["single", "multiple", "date", "code"]),
  options: z
    .array(z.strictObject({ id, label: z.string() }))
    .min(2)
    .exactOptional(),
  precision: z.enum(["day", "hour", "minute"]).exactOptional(),
  timeZone: timeZone.exactOptional(),
  startsHidden: z.boolean(),
  salt: base64,
  digests: z.array(base64).min(1),
  acceptedEvidence: z.array(id),
  minimumEvidence: z.int().min(0).max(5),
});

export const sealedSchema = z.strictObject({ iv: base64.length(16), data: base64 });

/** What an ending, or a part of it, waits for. All that is given must hold. */
export const needsSchema = z.strictObject({
  /** What the player did on the way. */
  path: conditionSchema.exactOptional(),
  /** What the player decided in the report. */
  choices: z
    .array(z.strictObject({ decisionId: id, optionId: id }))
    .min(1)
    .exactOptional(),
  /** Accepted evidence attached to right answers, in the whole report. */
  evidence: z.int().positive().exactOptional(),
});

export const endingBodySchema = z.strictObject({
  title: z.string(),
  whenProven: z.string().exactOptional(),
  whenNotProven: z.string(),
  /** Added after the text, in this order. */
  passages: z
    .array(z.strictObject({ needs: needsSchema, text: z.string().min(1) }))
    .exactOptional(),
});

export const endingSchema = z.strictObject({
  id,
  selectedBy: z.array(id).min(1),
  needs: needsSchema.exactOptional(),
  salt: base64,
  wrappedKeys: z.array(sealedSchema).min(1).max(16),
  body: sealedSchema,
});

/**
 * One part of the truth and where it was. The device holds `originId`, and `name` is of the item
 * itself, which the player may never have taken out.
 */
export const revelationSchema = z.strictObject({
  text: z.string().min(1),
  sources: z.array(z.strictObject({ itemId: id, originId: id, name: z.string() })).min(1),
});

/**
 * Something that the player decides and nobody grades: which of two versions the report adopts, or
 * whether something private goes in it.
 */
export const decisionSchema = z.strictObject({
  id,
  kind: z.enum(["version", "private"]),
  text: z.string().min(1),
  options: z.array(z.strictObject({ id, label: z.string().min(1) })).min(2),
  /** Missing means from the start. */
  appearsWhen: conditionSchema.exactOptional(),
});

/** Questions that the player may check together before delivering the report. */
export const questionGroupSchema = z.strictObject({ id, questionIds: z.array(id).min(2).max(3) });

export const reportSchema = z.strictObject({
  questions: z.array(questionSchema),
  groups: z.array(questionGroupSchema).exactOptional(),
  decisions: z.array(decisionSchema).exactOptional(),
  endings: z.array(endingSchema),
  defaultEnding: endingBodySchema,
  /** What really happened, shown once the case is over. Missing in cases from before it existed. */
  resolution: z.string().min(1).exactOptional(),
  /** Shown after the resolution, in this order. */
  revelations: z.array(revelationSchema).exactOptional(),
});

const fraction = z.number().min(0).max(1);

export const sheetListSchema = z.strictObject({
  id,
  label: z.string().min(1),
  options: z.array(z.strictObject({ id, label: z.string().min(1) })).min(2),
});

export const sheetSchema = z.strictObject({
  id,
  title: z.string().min(1),
  /** A picture of a device that shows who it is about, and which part of it. */
  itemId: id.exactOptional(),
  focus: z
    .strictObject({ x: fraction, y: fraction, width: fraction, height: fraction })
    .exactOptional(),
  startsHidden: z.boolean(),
  salt: base64,
  digest: base64,
});

/** Who is who. The answer of a sheet is one option of every list. */
export const sheetsSchema = z.strictObject({
  lists: z.array(sheetListSchema).min(1).max(4),
  sheets: z.array(sheetSchema).min(3).max(40),
});

const statementSchema = z.strictObject({ id, text: z.string().min(1) });
const statementsSchema = z.array(statementSchema).min(1);

export const interviewSchema = z.strictObject({
  id,
  name: z.string().min(1),
  /** Who it is, as anyone would know before asking. */
  description: z.string(),
  startsHidden: z.boolean(),
  greeting: z.string().min(1),
  topics: z
    .array(
      z.strictObject({
        id,
        question: z.string().min(1),
        /** Offered from the start when missing. */
        needs: conditionSchema.exactOptional(),
        statements: statementsSchema,
      }),
    )
    .min(1),
  /** What the person says when an item is shown about something that they said. */
  confrontations: z.array(
    z.strictObject({
      id,
      statementId: id,
      accepts: z.array(id).min(1),
      statements: statementsSchema,
    }),
  ),
  /** Answers to a proof that says nothing, in turns. */
  deflections: z.array(z.string().min(1)).min(1),
  /** Said when leaving, after too many of those. */
  goodbye: z.string().min(1),
});

/** Something that only an authority may order, and only with proof. */
export const requestSchema = z.strictObject({
  id,
  title: z.string().min(1),
  recipient: z.string().min(1),
  /** What it asks for, and what the proof must show. */
  description: z.string().min(1),
  startsHidden: z.boolean(),
  accepts: z.array(id).min(1),
  minimum: z.int().min(1).max(5),
  granted: z.string().min(1),
  denied: z.string().min(1),
});

const MAX_IMAGE = 700_000;

/** A page of the internet of the case. Nothing here ever goes to the real one. */
export const pageSchema = z.strictObject({
  id,
  address: z.string().min(3).max(200).regex(/^\S+$/),
  title: z.string().min(1),
  /** Markdown, where [text](address) goes to another page. */
  body: z.string().min(1),
  /** Words that find it without being written in it. */
  keywords: z.array(z.string().min(1)),
  /** When false, only its address opens it. */
  isIndexed: z.boolean(),
  image: z
    .strictObject({
      data: z
        .string()
        .max(MAX_IMAGE)
        .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/),
      alt: z.string().min(1),
    })
    .exactOptional(),
});

/** Records of the police archive or, with `deviceId`, what a device registered by itself. */
export const tableSchema = z.strictObject({
  id,
  deviceId: id.exactOptional(),
  /**
   * Which application of the device shows it, one line for each row. Calls start with the time and
   * who it was, contacts with the name.
   */
  app: z.enum(["calls", "contacts"]).exactOptional(),
  title: z.string().min(1),
  description: z.string(),
  /** Only for the archive. What is on a device arrives with it. */
  startsHidden: z.boolean(),
  columns: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        /** A time is ISO in UTC, shown in the zone of the device or of the case. */
        type: z.enum(["text", "time", "address"]),
      }),
    )
    .min(1)
    .max(10),
  rows: z
    .array(z.strictObject({ id, cells: z.array(z.string()) }))
    .min(1)
    .max(2000),
});

/** A file that the device no longer lists. What was lost is not in the package. */
export const deletedSchema = z.strictObject({
  id,
  deviceId: id,
  name: z.string().min(1),
  /** The folder where it was, as the player reads it. */
  path: z.string(),
  deletedAt: time,
  /** Base64. More than one is a text to put in order, and they are not in the right one. */
  pieces: z.array(z.base64()).min(1).max(6),
  lostBytes: z.int().min(0),
  /** Of the pieces in the right order. */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

const mapPoint = z.tuple([z.number(), z.number()]);

/** Drawn by the game. Every x and y is in meters, from the northwest corner. */
export const mapSchema = z.strictObject({
  title: z.string().min(1),
  north: z.number().min(-80).max(80),
  west: z.number().min(-180).max(180),
  width: z.number().min(200).max(100_000),
  height: z.number().min(200).max(100_000),
  areas: z
    .array(
      z.strictObject({
        kind: z.enum(["water", "park", "block", "building"]),
        points: z.array(mapPoint).min(3),
        label: z.string().min(1).exactOptional(),
      }),
    )
    .max(500),
  roads: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        points: z.array(mapPoint).min(2),
        width: z.number().min(2).max(60),
      }),
    )
    .max(300),
  places: z
    .array(z.strictObject({ id, name: z.string().min(1), x: z.number(), y: z.number() }))
    .max(200),
});

/** Files that a package may not have, since cases from before them do not. */
export const optionalSchemas = {
  "sheets.json": sheetsSchema,
  "interviews.json": z.array(interviewSchema),
  "requests.json": z.array(requestSchema),
  "web.json": z.array(pageSchema).max(300),
  "records.json": z.array(tableSchema),
  "deleted.json": z.array(deletedSchema),
  "map.json": mapSchema,
  /** What is heard in each sound, for who cannot hear it. */
  "transcripts.json": z.array(z.strictObject({ itemId: id, text: z.string().min(1) })),
} as const;

/** Every JSON file inside `content.bin`, by name. */
export const contentSchemas = {
  "briefing.json": briefingSchema,
  "people.json": z.array(personSchema),
  "devices.json": devicesSchema,
  "mail.json": z.array(mailMessageSchema),
  "messages.json": z.array(conversationSchema),
  "events.json": z.array(ruleSchema),
  "hints.json": z.array(hintSchema),
  "report.json": reportSchema,
} as const;

export type Manifest = z.infer<typeof manifestSchema>;
export type Briefing = z.infer<typeof briefingSchema>;
export type Person = z.infer<typeof personSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type DeviceProfile = z.infer<typeof deviceProfileSchema>;
export type VolumeRecord = z.infer<typeof volumeRecordSchema>;
export type EntryRecord = z.infer<typeof entryRecordSchema>;
export type MailMessage = z.infer<typeof mailMessageSchema>;
export type Conversation = z.infer<typeof conversationSchema>;
export type ToolId = z.infer<typeof toolIdSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type Hint = z.infer<typeof hintSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Sealed = z.infer<typeof sealedSchema>;
export type Ending = z.infer<typeof endingSchema>;
export type EndingBody = z.infer<typeof endingBodySchema>;
export type Needs = z.infer<typeof needsSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type QuestionGroup = z.infer<typeof questionGroupSchema>;
export type Revelation = z.infer<typeof revelationSchema>;
export type Report = z.infer<typeof reportSchema>;

export type Sheet = z.infer<typeof sheetSchema>;
export type SheetList = z.infer<typeof sheetListSchema>;
export type SheetsContent = z.infer<typeof sheetsSchema>;
export type Statement = z.infer<typeof statementSchema>;
export type Interview = z.infer<typeof interviewSchema>;
export type Page = z.infer<typeof pageSchema>;
export type Transcript = { itemId: string; text: string };
export type CaseMap = z.infer<typeof mapSchema>;
export type DeletedFile = z.infer<typeof deletedSchema>;
export type RecordTable = z.infer<typeof tableSchema>;
export type RecordRow = RecordTable["rows"][number];
export type RecordColumn = RecordTable["columns"][number];
export type OfficialRequest = z.infer<typeof requestSchema>;

export type CaseContent = {
  briefing: Briefing;
  people: Person[];
  devices: Device[];
  volumes: VolumeRecord[];
  entries: EntryRecord[];
  mail: MailMessage[];
  conversations: Conversation[];
  rules: Rule[];
  hints: Hint[];
  report: Report;
  sheets?: SheetsContent;
  interviews?: Interview[];
  requests?: OfficialRequest[];
  pages?: Page[];
  tables?: RecordTable[];
  deleted?: DeletedFile[];
  map?: CaseMap;
  transcripts?: Transcript[];
};

export type CasePackage = {
  manifest: Manifest;
  content: CaseContent;
  blobs: Map<string, Uint8Array>;
};
