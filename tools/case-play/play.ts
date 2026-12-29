import "fake-indexeddb/auto";
import { describeAnswer, isAnswered } from "../../src/applications/report/answers.ts";
import { createBoards } from "../../src/case-engine/boards.ts";
import { createCases } from "../../src/case-engine/cases.ts";
import { createCommunications } from "../../src/case-engine/communications.ts";
import type { StoredAnswer, VisibleQuestion } from "../../src/case-engine/report-types.ts";
import { createHints } from "../../src/case-engine/hints.ts";
import { createInterviews } from "../../src/case-engine/interviews.ts";
import { createReports } from "../../src/case-engine/reports.ts";
import { createRequests } from "../../src/case-engine/requests.ts";
import { createSheets } from "../../src/case-engine/sheets.ts";
import type { Answer } from "../../src/services/crypto/canonical.ts";
import { addCard, addLink, updateLink } from "../../src/services/board/board.ts";
import { createInvestigation } from "../../src/services/evidence/investigation.ts";
import { codecs, decodeSteps, type CodecStep } from "../../src/services/forensics/codecs.ts";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { readPdfText } from "../../src/services/forensics/pdf.ts";
import { createSearch } from "../../src/services/search/search.ts";
import { showCell } from "../../src/case-engine/places.ts";
import { parseCoordinates, showCoordinates, showDistance, showDuration, speeds, lengthOf, toCoordinates, toPoint } from "../../src/services/geo/geo.ts";
import { createMaps } from "../../src/case-engine/map.ts";
import { createRecovery } from "../../src/case-engine/recovery.ts";
import { createTables } from "../../src/case-engine/tables.ts";
import { createWeb } from "../../src/case-engine/web.ts";
import { createTerminal } from "../../src/services/terminal/terminal.ts";
import type { Result, VirtualEntry, VirtualFile } from "../../src/services/vfs/types.ts";
import { createVfs } from "../../src/services/vfs/vfs.ts";
import { investigationErrorMessages } from "../../src/shared/errors.ts";
import { decodeText, formatDateTime } from "../../src/shared/text.ts";
import { openDatabase } from "../../src/storage/database.ts";

// Offers what the interface offers, and nothing else: no IDs, no accepted answers, no fact graph.
const HELP = `Commands:
  briefing                      case briefing and people
  ls [folder]                   list a folder, or the volumes
  cat <file>                    read text
  view <file>                   save the file to look at it as an image
  meta <file>                   embedded and file system metadata
  search <text> [<filter>...]   find in names, texts, notes, e-mails and conversations; not in hidden items.
                                Filters: person="Ana Reis" kind=mail from=2026-01-31 to=2026-02-01
                                (kinds: file, note, mail, message)
  extract <file>                extract a ZIP, whatever its name
  unlock <file> <password>      open a protected file
  passwords                     passwords that worked
  terminal <line>               run one line in the Terminal, such as terminal "xxd -l 32 a.jpg"
  decode <text> <step>...       decode a text. Steps: base64, hex, xor:key, caesar:3, vigenere:word
  mail                          list the e-mails, numbered
  mail <number>                 read an e-mail
  chats                         list the conversations, numbered
  chats <number>                read a conversation, with its messages numbered
  collect <file>                save as evidence
  collect mail <number>         save an e-mail as evidence
  collect chat <number> <message>
                                save a message of a conversation as evidence
  evidence                      list the evidence, with its origin
  contradict <evidence> <evidence>
                                say on the board that two do not fit together. The case may react
  sheets                        who is who: each sheet, its lists and what you said
  identify <sheet> <option>...  one option number for each list, or - for none. Three right
                                sheets are confirmed together
  archive                       tables of the police archive, numbered, with their fields
  archive <table> <text>...     search it: one text for each field, or - for any
  traces                        what the devices registered by themselves, numbered
  traces <table>                read it, with the rows numbered
  collect trace <table> <row>   save a row as evidence
  collect record <table> <text>...
                                save the only row of the archive that these fields find
  deleted                       deleted files of the devices, numbered, with their pieces
  recover <file> [<piece>...]   put one in the case folder; with pieces, in the right order
  map                           streets and places of the map, with their coordinates
  map <point> <point>...        length of a path; a point is a place or "-3.10, -60.02"
  web <words>                   search the internet of the case; five results at most
  open <address>                open a page
  collect page <address>        save an opened page as evidence
  interviews                    who can be heard, numbered
  interviews <person>           all that was said, with the statements and questions numbered
  ask <person> <question>       ask it
  show <person> <statement> <evidence>
                                show evidence against a statement. Three wrong ones end the talk
  callback <person>             call back who left
  collect statement <person> <statement>
                                save a statement as evidence
  requests                      official requests, numbered, with the answers so far
  request <number> <evidence>   send one with evidence numbers (1 or 1,3), up to five
  questions                     questions of the report and current answers
  answer <question> <value>     option number (1 or 1,3), date (2026-01-31T14:05) or code
  attach <question> <evidence>  evidence numbers (1 or 1,3), up to five, replacing the previous
  together <question>           check the whole group of that question. It only says if all of it holds;
                                after a failure, change an answer and attach something new
  decide <decision> <option>    what the report adopts, or leaves out. The ending answers to it
  hint <question>               next hint; the third about something is the answer
  check                         what is missing in the report
  submit                        deliver the report; the case closes only if all of it is confirmed
  giveup                        close the case anyway, and read what happened
Paths start with the volume, such as "/Volume/Folder/file.txt". Quote paths with spaces.`;

const resultLabels = {
  proven: "Comprovado",
  unproven: "Correto, sem prova suficiente",
  unconfirmed: "Não confirmado",
};

const groupStates = {
  incomplete: "falta resposta ou evidência",
  ready: "pronto para conferir",
  unchanged: "mude uma resposta e anexe uma evidência nova",
  confirmed: "conferido",
};

export type Reply = {
  output: string;
  /** Must be run again, in order, to rebuild this state. */
  isChange: boolean;
  file?: { name: string; bytes: Uint8Array };
};
export type Player = { run(command: string[]): Promise<Reply> };

/** Shown to the player as it is. */
class PlayFailure extends Error {}

let count = 0;

export async function createPlayer(packed: Uint8Array): Promise<Player> {
  count += 1;
  const db = openDatabase(`case-play-${String(count)}`);
  const vfs = createVfs(db);
  const clock = { take: () => 0 };
  const cases = createCases(db);
  const investigation = createInvestigation(db, vfs, clock);
  const reports = createReports(db, clock);
  const hints = createHints(db, clock);
  const boards = createBoards(db, clock);
  const sheets = createSheets(db, clock);
  const web = createWeb(db);
  const tables = createTables(db);
  const recovery = createRecovery(db);
  const maps = createMaps(db, clock);
  const requests = createRequests(db, clock);
  const interviews = createInterviews(db, clock);
  const communications = createCommunications(db);
  const search = createSearch(db, communications);

  const terminal = createTerminal({ vfs, investigation });

  const imported = await cases.importPackage(packed);
  if (!imported.ok) throw new Error(`${imported.error.code} ${imported.error.detail}`);
  const caseId = imported.value;
  await cases.open(caseId);

  function need<T>(result: Result<T, { code: keyof typeof investigationErrorMessages }>): T {
    if (result.ok) return result.value;
    const { title, body } = investigationErrorMessages[result.error.code];
    throw new PlayFailure(`${title}: ${body}`);
  }
  const usage = (): never => {
    throw new PlayFailure(HELP);
  };
  const reply = (output: string): Reply => ({ output, isChange: false });
  const changed = (output: string): Reply => ({ output, isChange: true });

  async function find(path: string | undefined): Promise<VirtualEntry> {
    const [, volumeName, ...rest] = (path ?? usage()).split("/");
    const volume = need(await vfs.volumes()).find(({ name }) => name === volumeName);
    if (!volume) return need({ ok: false, error: { code: "NOT_FOUND" } });
    return need(await vfs.resolvePath(volume.id, rest.join("/")));
  }

  async function findFile(path: string | undefined): Promise<VirtualFile> {
    const entry = await find(path);
    return entry.kind === "file" ? entry : need({ ok: false, error: { code: "WRONG_KIND" } });
  }

  async function pathOf(entry: VirtualEntry): Promise<string> {
    const volume = need(await vfs.volumes()).find(({ id }) => id === entry.volumeId);
    const above = need(await vfs.ancestors(entry.id)).slice(1);
    return ["", volume?.name ?? "", ...above.map(({ name }) => name), entry.name].join("/");
  }

  async function zoneOf(entry: VirtualEntry): Promise<string | undefined> {
    return need(await vfs.volumes()).find(({ id }) => id === entry.volumeId)?.timeZone;
  }

  async function noticesFrom(start: number): Promise<string[]> {
    const details = await cases.get(caseId);
    return (details?.notices ?? []).slice(start).map(({ title, body }) => `[${title}] ${body}`);
  }

  /** Numbered from 1, in the order of the mailboxes. */
  async function mails() {
    const mailboxes = (await communications.mail())?.mailboxes ?? [];
    return mailboxes.flatMap(({ messages, ...mailbox }) =>
      messages.map((message) => ({ mailbox, message })),
    );
  }

  const chatAt = async (position: string | undefined) =>
    (await communications.chats())?.chats[Number(position) - 1] ?? usage();

  /** People and their statements, numbered from 1. */
  async function personAt(position: string | undefined) {
    const person = (await interviews.list(caseId))[Number(position) - 1] ?? usage();
    const statements = person.lines.flatMap((line) => (line.kind === "statement" ? [line] : []));
    return { person, statements };
  }

  async function describePerson(position: string | undefined): Promise<string> {
    const { person } = await personAt(position);
    let number = 0;
    const said = person.lines.map((line) => {
      if (line.kind === "question") return `> ${line.text}`;
      if (line.kind === "shown") return `> [evidência ${String(line.number)}] sobre "${line.about}"`;
      if (line.kind === "returned") return "> [chamada de novo]";
      if (line.kind === "said") return line.text;
      number += 1;
      return `${String(number)}. ${line.text}`;
    });
    const questions = person.topics.map(
      ({ question, isAsked }, index) =>
        `   ${String(index + 1)}) ${question}${isAsked ? " [feita]" : ""}`,
    );
    return [
      `${person.name}: ${person.description}`,
      ...said,
      person.isAway ? "Foi embora." : `Paciência: ${String(person.patience)}`,
      "Perguntas:",
      ...questions,
    ].join("\n");
  }

  async function searchArchive(position: string | undefined, texts: string[]) {
    const table = (await tables.archive(caseId))[Number(position) - 1] ?? usage();
    const filters = texts.map((text) => (text === "-" ? "" : text));
    const found = (await tables.find(caseId, table.id, filters)) ?? usage();
    const zone = (await cases.get(caseId))?.briefing.timeZone ?? "UTC";
    return { table, found, zone };
  }

  async function evidenceAt(list: string | undefined): Promise<string[]> {
    const evidence = await investigation.list(caseId);
    return (list ?? usage()).split(",").map((part) => {
      const item = evidence.find(({ number }) => number === Number(part));
      if (!item) throw new PlayFailure("No such evidence.");
      return item.id;
    });
  }

  const pathsOf = async (files: VirtualFile[]) =>
    (await Promise.all(files.map(pathOf))).map((path) => `   Anexo: ${path}`);

  async function draft() {
    const current = await reports.draft(caseId);
    if (!current) throw new PlayFailure("O caso está encerrado.");
    return current;
  }

  /** Questions are numbered from 1, as in the interface. */
  async function questionAt(position: string | undefined) {
    const { questions, answers } = await draft();
    const question = questions[Number(position) - 1] ?? usage();
    const stored = answers.find(({ questionId }) => questionId === question.id);
    const empty = { caseId, questionId: question.id, explanation: "", evidenceIds: [] };
    return { question, answer: stored ?? (empty satisfies StoredAnswer) };
  }

  function parseAnswer(question: VisibleQuestion, value: string): Answer {
    if (question.type === "single" || question.type === "multiple") {
      const ids = value.split(",").map((part) => question.options?.[Number(part) - 1]?.id);
      const known = ids.filter((id) => id !== undefined);
      const [first] = known;
      const isValid =
        known.length === ids.length && (question.type === "multiple" || ids.length === 1);
      if (!isValid || first === undefined) throw new PlayFailure("Use the option numbers.");
      return question.type === "multiple" ? known : first;
    }
    if (!isAnswered(question, value)) {
      throw new PlayFailure("Use a date such as 2026-01-31, 2026-01-31T14 or 2026-01-31T14:05.");
    }
    return value;
  }

  const commands: Record<string, (args: string[]) => Promise<Reply>> = {
    briefing: async () => {
      const details = await cases.get(caseId);
      if (!details) return usage();
      const { title, briefing, people } = details;
      const list = people.map(({ name, description }) => `- ${name}: ${description}`);
      return reply(
        [
          title,
          formatDateTime(briefing.startsAt, briefing.timeZone),
          briefing.body,
          "Pessoas:",
          ...list,
          ...(await noticesFrom(0)),
        ].join("\n"),
      );
    },

    ls: async ([path]) => {
      if (path === undefined || path === "/") {
        const volumes = need(await vfs.volumes());
        return reply(
          volumes
            .map(({ name, access }) => `/${name}${access === "read" ? " (somente leitura)" : ""}`)
            .join("\n"),
        );
      }
      const directory = await find(path);
      const zone = await zoneOf(directory);
      const entries = need(await vfs.list(directory.id));
      const lines = entries
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((entry) =>
          [
            entry.kind === "directory" ? `${entry.name}/` : entry.name,
            entry.kind === "file" ? `${String(entry.size)} B` : "pasta",
            formatDateTime(entry.modifiedAt, zone),
            ...(entry.isHidden ? ["[oculto]"] : []),
          ].join("  "),
        );
      return reply(lines.join("\n") || "(vazio)");
    },

    cat: async ([path]) => {
      const file = await findFile(path);
      const bytes = need(await vfs.read(file.id));
      await investigation.opened(file.id);
      const pdf = await readPdfText(bytes);
      if (pdf !== null) return changed(pdf);
      if (bytes.includes(0)) return changed("Este arquivo não é texto.");
      return changed(decodeText(bytes));
    },

    view: async ([path]) => {
      const file = await findFile(path);
      const bytes = need(await vfs.read(file.id));
      await investigation.opened(file.id);
      return { ...changed(file.name), file: { name: file.name, bytes } };
    },

    meta: async ([path]) => {
      const file = await findFile(path);
      await investigation.analyzed(file.id, "metadata");
      const zone = await zoneOf(file);
      const fields = await readMetadata(need(await vfs.read(file.id)));
      return changed(
        [
          `Criado: ${formatDateTime(file.createdAt, zone)}`,
          `Modificado: ${formatDateTime(file.modifiedAt, zone)}`,
          ...(file.accessedAt === undefined
            ? []
            : [`Acessado: ${formatDateTime(file.accessedAt, zone)}`]),
          ...(zone === undefined ? [] : [`Fuso horário: ${zone}`]),
          ...(fields.length === 0
            ? ["Nenhum dado embutido foi encontrado."]
            : fields.map(({ name, value }) => `${name}: ${value}`)),
        ].join("\n"),
      );
    },

    search: async (words) => {
      const [text, ...rest] = words;
      const filters = Object.fromEntries(
        rest.map((word): [string, string] => {
          const at = word.indexOf("=");
          return [word.slice(0, at), word.slice(at + 1)];
        }),
      );
      const { matches, total } = await search.find(text ?? usage(), filters);
      const position = new Map(
        (await mails()).map(({ message }, index) => [message.id, index + 1]),
      );
      const all = (await communications.chats())?.chats ?? [];
      const lines = matches.map((match) => {
        const place =
          match.kind === "mail"
            ? `mail ${String(position.get(match.mail.id))}`
            : match.kind === "message"
              ? `chats ${String(all.findIndex(({ id }) => id === match.chatId) + 1)}`
              : match.path;
        return match.excerpt === undefined ? place : `${place}: ${match.excerpt}`;
      });
      if (total > matches.length) lines.push("Há mais. Use um texto mais específico.");
      return reply(lines.join("\n") || "Nada encontrado.");
    },

    extract: async ([path]) => {
      const directory = need(await investigation.extract((await findFile(path)).id));
      return changed(`Extraído em ${await pathOf(directory)}`);
    },

    unlock: async ([path, password]) => {
      const file = await findFile(path);
      const opened = need(await investigation.unlock(file.id, password ?? usage()));
      return changed(`Aberto: ${await pathOf(opened)}`);
    },

    passwords: async () =>
      reply((await investigation.passwords(caseId)).join("\n") || "Nenhuma senha."),

    terminal: async (args) => {
      const { output } = await terminal.run(args.join(" "));
      return changed([output, `${terminal.cwd()} $`].filter((line) => line !== "").join("\n"));
    },

    decode: ([text, ...parts]) => {
      const steps = parts.map((part): CodecStep => {
        const cut = part.indexOf(":");
        const name = cut === -1 ? part : part.slice(0, cut);
        const codec = codecs.find((one) => one === name) ?? usage();
        return cut === -1 ? { codec } : { codec, key: part.slice(cut + 1) };
      });
      if (text === undefined || steps.length === 0) return usage();
      const decoded = decodeSteps(new TextEncoder().encode(text), steps);
      if (!decoded.ok) {
        const { code, step } = decoded.error;
        return Promise.resolve(reply(`Step ${String(step + 1)}: ${code}`));
      }
      return Promise.resolve(reply(decodeText(decoded.value)));
    },

    mail: async ([position]) => {
      const list = await mails();
      if (position === undefined) {
        const lines = list.map(
          ({ mailbox, message }, index) =>
            `${String(index + 1)}. [${mailbox.name}, ${message.folder}] ${message.from}: ${message.subject} (${formatDateTime(message.sentAt, mailbox.timeZone)})`,
        );
        return reply(lines.join("\n") || "Nenhum e-mail.");
      }
      const { mailbox, message } = list[Number(position) - 1] ?? usage();
      await investigation.openedMessages(caseId, [message.id]);
      return changed(
        [
          `Assunto: ${message.subject}`,
          `De: ${message.from}`,
          `Para: ${message.to.join(", ")}`,
          ...(message.cc.length > 0 ? [`Cc: ${message.cc.join(", ")}`] : []),
          formatDateTime(message.sentAt, mailbox.timeZone),
          message.body,
          ...(await pathsOf(message.attachments)),
        ].join("\n"),
      );
    },

    chats: async ([position]) => {
      if (position === undefined) {
        const list = (await communications.chats())?.chats ?? [];
        return reply(
          list
            .map(({ title, deviceName, sharedId }, index) => {
              const others = list.flatMap((one, position) =>
                sharedId !== undefined && one.sharedId === sharedId && position !== index
                  ? [String(position + 1)]
                  : [],
              );
              const link = others.length > 0 ? `, a mesma conversa que ${others.join(" e ")}` : "";
              return `${String(index + 1)}. ${title} (${deviceName}${link})`;
            })
            .join("\n") || "Nenhuma conversa.",
        );
      }
      const { participants, messages, timeZone } = await chatAt(position);
      await investigation.openedMessages(
        caseId,
        messages.map(({ id }) => id),
      );
      const lines = [`Participantes: ${participants.join(", ")}`];
      for (const [index, { sender, sentAt, text, attachments }] of messages.entries()) {
        lines.push(
          `${String(index + 1)}. ${formatDateTime(sentAt, timeZone)} ${sender}: ${text}`,
          ...(await pathsOf(attachments)),
        );
      }
      return changed(lines.join("\n"));
    },

    archive: async ([position, ...texts]) => {
      const list = await tables.archive(caseId);
      if (position === undefined) {
        const lines = list.map(
          ({ title, columns }, index) =>
            `${String(index + 1)}. ${title} [${columns.map(({ label }) => label).join(", ")}]`,
        );
        return reply(lines.join("\n") || "Nenhum registro.");
      }
      const { table, found, zone } = await searchArchive(position, texts);
      if (found.isVague) return reply("Escreva pelo menos três letras em algum campo.");
      if (found.rows.length === 0) return reply(`${String(found.total)} registros.`);
      await investigation.openedMessages(caseId, found.rows.map(({ id }) => id));
      return changed(
        found.rows
          .map(({ cells }) => cells.map((cell, at) => showCell(table.columns[at], cell, zone)).join("  "))
          .join("\n"),
      );
    },

    traces: async ([position]) => {
      const list = await tables.traces(caseId);
      if (position === undefined) {
        const lines = list.map(
          ({ title, deviceName }, index) => `${String(index + 1)}. ${title} (${deviceName})`,
        );
        return reply(lines.join("\n") || "Nenhum registro.");
      }
      const table = list[Number(position) - 1] ?? usage();
      await investigation.openedMessages(caseId, table.rows.map(({ id }) => id));
      return changed(
        [
          `${table.title}, ${table.timeZone}`,
          table.columns.map(({ label }) => label).join("  "),
          ...table.rows.map(({ cells }, index) => {
            const shown = cells.map((cell, at) => showCell(table.columns[at], cell, table.timeZone));
            return `${String(index + 1)}. ${shown.join("  ")}`;
          }),
        ].join("\n"),
      );
    },

    map: async (points) => {
      const map = (await maps.read(caseId))?.map;
      if (!map) return reply("Este caso não tem mapa.");
      const at = (x: number, y: number) => showCoordinates(toCoordinates(map, { x, y }));
      if (points.length === 0) {
        return reply(
          [
            ...map.places.map(({ name, x, y }) => `${name} (${at(x, y)})`),
            ...map.roads.map(
              ({ name, points: path }) => `${name}: ${path.map(([x, y]) => at(x, y)).join(" | ")}`,
            ),
          ].join("\n"),
        );
      }
      const path = points.map((text) => {
        const coordinates = parseCoordinates(text);
        return coordinates
          ? toPoint(map, coordinates)
          : (map.places.find(({ name }) => name === text) ?? usage());
      });
      const meters = lengthOf(path);
      const times = Object.entries(speeds).map(
        ([name, speed]) => `${name}: ${showDuration(meters, speed)}`,
      );
      return reply([showDistance(meters), ...times].join("\n"));
    },

    deleted: async () => {
      const list = await recovery.list(caseId);
      const lines = list.map(({ name, path, deviceName, deletedAt, timeZone, lostBytes, pieces }, index) =>
        [
          `${String(index + 1)}. ${name} (${deviceName}, ${path}), ${formatDateTime(deletedAt, timeZone)}, ${String(lostBytes)} bytes perdidos`,
          ...(pieces ?? []).map((text, at) => `   pedaço ${String(at + 1)}: ${text}`),
        ].join("\n"),
      );
      return reply(lines.join("\n") || "Nenhum arquivo apagado.");
    },

    recover: async ([position, ...pieces]) => {
      const { id } = (await recovery.list(caseId))[Number(position) - 1] ?? usage();
      const order = pieces.length === 0 ? [0] : pieces.map((piece) => Number(piece) - 1);
      const file = need(await investigation.recover(caseId, id, order));
      return changed(`${file.name} está na pasta do caso.`);
    },

    collect: async ([path, position, message, ...more]) => {
      const collectOne = async () => {
        if (path === "trace") {
          const table = (await tables.traces(caseId))[Number(position) - 1] ?? usage();
          const { id } = table.rows[Number(message) - 1] ?? usage();
          return investigation.collectMessage(caseId, id);
        }
        if (path === "record") {
          const { found } = await searchArchive(position, [message ?? "-", ...more]);
          const [row] = found.rows;
          if (!row || found.rows.length > 1) throw new PlayFailure("Mais de um registro, ou nenhum.");
          await investigation.openedMessages(caseId, [row.id]);
          return investigation.collectMessage(caseId, row.id);
        }
        if (path === "page") {
          const page = (await web.page(caseId, position ?? usage())) ?? usage();
          return investigation.collectMessage(caseId, page.id);
        }
        if (path === "statement") {
          const { statements } = await personAt(position);
          const { id } = statements[Number(message) - 1] ?? usage();
          return investigation.collectMessage(caseId, id);
        }
        if (path === "mail") {
          const { id } = ((await mails())[Number(position) - 1] ?? usage()).message;
          return investigation.collectMessage(caseId, id);
        }
        if (path === "chat") {
          const { id } = (await chatAt(position)).messages[Number(message) - 1] ?? usage();
          return investigation.collectMessage(caseId, id);
        }
        return investigation.collect((await findFile(path)).id);
      };
      const { evidence } = need(await collectOne());
      return changed(`Evidência ${String(evidence.number)}: ${evidence.title}`);
    },

    evidence: async () => {
      const lines: string[] = [];
      for (const { id, number, sha256 } of await investigation.list(caseId)) {
        const custody = await investigation.custody(id);
        const chain = custody?.chain.map(({ name }) => name).join(" → ") ?? "";
        lines.push(`${String(number)}. ${chain} (${custody?.deviceName ?? ""})  ${sha256 ?? ""}`);
      }
      return reply(lines.join("\n") || "Nenhuma evidência.");
    },

    contradict: async (numbers) => {
      const evidence = await investigation.list(caseId);
      const [one, other] = numbers.map((part) => {
        const item = evidence.find(({ number }) => number === Number(part));
        if (!item) throw new PlayFailure("No such evidence.");
        return item.id;
      });
      if (one === undefined || other === undefined || one === other) return usage();
      const link = `${one} ${other}`;
      await boards.change(caseId, (board) => {
        const cards = [one, other].map(
          (id) => ({ id, x: 0, y: 0, kind: "evidence", evidenceId: id }) as const,
        );
        const pinned = cards.reduce(addCard, board);
        return updateLink(addLink(pinned, { id: link, from: one, to: other }), link, {
          kind: "contradiction",
        });
      });
      return changed("Anotado no quadro.");
    },

    sheets: async () => {
      const state = await sheets.list(caseId);
      if (!state) return reply("Este caso não tem fichas.");
      return reply(
        [
          ...state.lists.map(({ label, options }) =>
            [`${label}:`, ...options.map((one, index) => `${String(index + 1)}) ${one.label}`)].join(" "),
          ),
          ...state.sheets.map(({ title, choices, isConfirmed }, index) => {
            const said = choices.map(
              (choice, list) => state.lists[list]?.options.find(({ id }) => id === choice)?.label ?? "-",
            );
            return `${String(index + 1)}. ${title} [${said.join(", ")}]${isConfirmed ? " CONFIRMADA" : ""}`;
          }),
        ].join("\n"),
      );
    },

    identify: async ([position, ...numbers]) => {
      const state = await sheets.list(caseId);
      const sheet = state?.sheets[Number(position) - 1] ?? usage();
      if (numbers.length !== state?.lists.length) return usage();
      for (const [index, number] of numbers.entries()) {
        const option = state.lists[index]?.options[Number(number) - 1];
        if (number !== "-" && !option) return usage();
        await sheets.choose(caseId, sheet.id, index, option?.id ?? null);
      }
      return changed("Anotado na ficha.");
    },

    interviews: async ([position]) => {
      if (position !== undefined) return reply(await describePerson(position));
      const people = await interviews.list(caseId);
      const lines = people.map(({ name, isAway }, index) => {
        return `${String(index + 1)}. ${name}${isAway ? " (foi embora)" : ""}`;
      });
      return reply(lines.join("\n") || "Ninguém para ouvir.");
    },

    ask: async ([position, number]) => {
      const { person } = await personAt(position);
      const topic = person.topics[Number(number) - 1] ?? usage();
      await interviews.ask(caseId, person.id, topic.id);
      return changed(await describePerson(position));
    },

    show: async ([position, number, evidenceNumber]) => {
      const { person, statements } = await personAt(position);
      const statement = statements[Number(number) - 1] ?? usage();
      const evidence = await investigation.list(caseId);
      const item = evidence.find((one) => one.number === Number(evidenceNumber));
      if (!item) throw new PlayFailure("No such evidence.");
      const result = await interviews.show(caseId, person.id, statement.id, item.id);
      if (result === "repeated") return reply("Isso já foi mostrado.");
      return changed(await describePerson(position));
    },

    callback: async ([position]) => {
      const { person } = await personAt(position);
      await interviews.callBack(caseId, person.id);
      return changed(await describePerson(position));
    },

    web: async (words) => {
      const { results, isPartial } = await web.search(caseId, words.join(" "));
      const lines = results.map(({ title, address, excerpt }) => `${title} <${address}>\n   ${excerpt}`);
      if (isPartial) lines.push("Há outros resultados. Use palavras mais específicas.");
      return reply(lines.join("\n") || "Nada encontrado.");
    },

    open: async ([address]) => {
      const page = await web.page(caseId, address ?? usage());
      if (!page) return reply("Página não encontrada.");
      await investigation.openedMessages(caseId, [page.id]);
      return changed(
        [page.title, ...(page.image ? [`[imagem: ${page.image.alt}]`] : []), page.body].join("\n"),
      );
    },

    requests: async () => {
      const lines = (await requests.list(caseId)).flatMap((one, index) => [
        `${String(index + 1)}. ${one.title} (para ${one.recipient})`,
        `   ${one.description}`,
        ...one.attempts.map(({ evidence, isGranted, reply: answer }) => {
          const numbers = evidence.map(({ number }) => String(number)).join(", ");
          return `   Evidências ${numbers}: ${isGranted ? "ACEITO" : "NEGADO"}. ${answer}`;
        }),
      ]);
      return reply(lines.join("\n") || "Nenhum pedido.");
    },

    request: async ([position, list]) => {
      const { id } = (await requests.list(caseId))[Number(position) - 1] ?? usage();
      const result = await requests.send(caseId, id, await evidenceAt(list));
      if (result === "repeated") return reply("Isso já foi enviado e negado.");
      if (result === null) return reply("Este pedido não pode ser enviado assim.");
      return changed(result === "granted" ? "Pedido aceito." : "Pedido negado.");
    },

    questions: async () => {
      const { questions, answers, groups, decisions } = await draft();
      const evidence = await investigation.list(caseId);
      const lines = questions.flatMap((question, index) => {
        const stored = answers.find(({ questionId }) => questionId === question.id);
        const numbers = evidence
          .filter(({ id }) => stored?.evidenceIds.includes(id))
          .map(({ number }) => String(number));
        const { options = [], precision, timeZone } = question;
        return [
          `${String(index + 1)}. ${question.text}`,
          ...options.map(({ label }, option) => `   ${String(option + 1)}) ${label}`),
          ...(question.type === "multiple" ? ["   Aceita várias opções."] : []),
          ...(precision ? [`   Precisão: ${precision}, fuso ${timeZone ?? ""}`] : []),
          `   Resposta: ${describeAnswer(question, stored?.answer)}`,
          `   Evidências: ${numbers.join(", ") || "nenhuma"}`,
        ];
      });
      for (const { questionIds, state } of groups) {
        const numbers = questionIds.map((id) => String(questions.findIndex((one) => one.id === id) + 1));
        lines.push(`Conferir juntos: quesitos ${numbers.join(", ")} (${groupStates[state]})`);
      }
      decisions.forEach(({ id, text, options }, index) => {
        const chosen = answers.find(({ questionId }) => questionId === id)?.answer;
        lines.push(`Decisão ${String(index + 1)}. ${text}`);
        options.forEach((one, option) => {
          lines.push(`   ${String(option + 1)}) ${one.label}${one.id === chosen ? " (escolhida)" : ""}`);
        });
      });
      return reply(lines.join("\n"));
    },

    answer: async ([position, value]) => {
      const { question, answer } = await questionAt(position);
      const next = parseAnswer(question, value ?? usage());
      await reports.saveAnswer({ ...answer, answer: next });
      return changed(describeAnswer(question, next));
    },

    attach: async ([position, list]) => {
      const { answer } = await questionAt(position);
      const evidenceIds = await evidenceAt(list);
      if (evidenceIds.length > 5) throw new PlayFailure("At most five.");
      await reports.saveAnswer({ ...answer, evidenceIds });
      return changed(`${String(evidenceIds.length)} anexada(s)`);
    },

    together: async ([position]) => {
      const { question } = await questionAt(position);
      const group = (await draft()).groups.find(({ questionIds }) => questionIds.includes(question.id));
      if (!group) return reply("Este quesito não se confere em conjunto.");
      if (group.state !== "ready") return reply(groupStates[group.state]);
      const holds = await reports.checkGroup(caseId, group.id);
      return changed(holds ? "O conjunto se sustenta." : "O conjunto não se sustenta.");
    },

    decide: async ([position, value]) => {
      const decision = (await draft()).decisions[Number(position) - 1] ?? usage();
      const option = decision.options[Number(value) - 1] ?? usage();
      await reports.saveAnswer({
        caseId,
        questionId: decision.id,
        answer: option.id,
        explanation: "",
        evidenceIds: [],
      });
      return changed(option.label);
    },

    hint: async ([position]) => {
      const { question } = await questionAt(position);
      const text = await hints.take(caseId, question.id);
      return text === null ? reply("Nenhuma dica nova para este quesito.") : changed(text);
    },

    check: async () => {
      const { questions, answers } = await draft();
      const issues = questions.flatMap((question, index) => {
        const stored = answers.find(({ questionId }) => questionId === question.id);
        const name = `Quesito ${String(index + 1)}`;
        if (!isAnswered(question, stored?.answer)) return [`${name}: sem resposta.`];
        return stored?.evidenceIds.length ? [] : [`${name}: resposta sem evidência.`];
      });
      return reply(issues.join("\n") || "Todos os quesitos têm resposta e evidência.");
    },

    submit: () => deliver(false),
    giveup: () => deliver(true),
  };

  async function deliver(isFinal: boolean): Promise<Reply> {
    const result = await reports.submit(caseId, { isFinal });
    if (!result.ok) {
      if (result.error.code !== "NOT_CONFIRMED") throw new PlayFailure("O caso está encerrado.");
      return changed("Alguma coisa neste laudo não se confirma, ou ainda falta descobrir.");
    }
    const { ending, questions, resolution, revelations = [] } = result.value;
    return changed(
      [
        ending.title,
        ending.text,
        ...(resolution === undefined ? [] : ["O que aconteceu:", resolution]),
        ...revelations.flatMap(({ text, sources }) => [
          text,
          ...sources.map(({ name, deviceName }) => `   ${name} (${deviceName})`),
        ]),
        ...questions.map(
          ({ result: grade }, index) => `Quesito ${String(index + 1)}: ${resultLabels[grade]}`,
        ),
      ].join("\n"),
    );
  }

  return {
    run: async ([name = "", ...args]) => {
      const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
      if (!command) return reply(HELP);
      try {
        const { length } = await noticesFrom(0);
        const result = await command(args);
        const news = result.isChange ? await noticesFrom(length) : [];
        return { ...result, output: [result.output, ...news].join("\n") };
      } catch (error) {
        if (error instanceof PlayFailure) return reply(error.message);
        throw error;
      }
    },
  };
}
