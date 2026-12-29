import { investigationErrorMessages } from "../../shared/errors.ts";
import { decodeText, formatDateTime } from "../../shared/text.ts";
import { sha256 } from "../crypto/hash.ts";
import type { Investigation, InvestigationErrorCode } from "../evidence/investigation.ts";
import { extractZip } from "../forensics/archives.ts";
import { decodeSteps } from "../forensics/codecs.ts";
import { formatRow, parseOffset, ROW_BYTES } from "../forensics/hex.ts";
import { readMetadata } from "../forensics/metadata.ts";
import { describeType } from "../forensics/signatures.ts";
import { readPdfText } from "../forensics/pdf.ts";
import { findStrings } from "../forensics/strings.ts";
import { foldText } from "../vfs/names.ts";
import type { Result, VirtualDirectory, VirtualEntry, VirtualFile, Volume } from "../vfs/types.ts";
import type { Vfs } from "../vfs/vfs.ts";
import { parseLine, quote, tokenize } from "./parse.ts";

export type TerminalReply = { output: string; isError?: boolean; clears?: boolean };

/** Asks the player to earn the content. False when they give up. */
export type Challenge = (kind: "extract" | "decode", bytes: Uint8Array) => Promise<boolean>;

export interface Terminal {
  /** Absolute, starting with the name of the volume. */
  cwd(): string;
  run(line: string): Promise<TerminalReply>;
  /** The line with its last word completed as far as possible, and the choices left. */
  complete(line: string): Promise<{ line: string; options: string[] }>;
}

const HOME = "/Estação de trabalho/Documentos";
/** A whole large file in hexadecimal would freeze the window. */
const XXD_LIMIT = 256 * 1024;

const help: [string, string][] = [
  ["help", "mostra esta lista"],
  ["clear", "limpa a tela"],
  ["pwd", "mostra a pasta atual"],
  ["ls [-a] [-l] [pasta]", "lista a pasta. -a inclui ocultos, -l mostra tamanho e data"],
  ["cd [pasta]", "muda de pasta. cd / mostra onde estão os dispositivos"],
  ["history", "mostra os comandos anteriores"],
  ["cat <arquivo>", "mostra o texto do arquivo"],
  ["stat <item>", "mostra tamanho, datas e tipo"],
  ["find [pasta] <texto>", "procura por parte do nome, também em subpastas"],
  ["grep <texto> <item>", "procura um texto dentro do arquivo ou da pasta"],
  ["file <arquivo>", "identifica o tipo pelo conteúdo"],
  ["strings <arquivo>", "mostra os textos legíveis de qualquer arquivo"],
  ["pdftotext <arquivo>", "mostra o texto de um PDF"],
  ["xxd [-s posição] [-l tamanho] <arquivo>", "mostra os bytes"],
  ["sha256sum <arquivo>", "calcula o hash SHA-256"],
  ["exif <arquivo>", "mostra os metadados embutidos"],
  ["base64 -d <arquivo>", "decodifica Base64"],
  ["cp <item> <destino>", "copia para a estação de trabalho"],
  ["mkdir <pasta>", "cria uma pasta"],
  ["rm <item>", "manda para a lixeira"],
  ["unzip <arquivo>", "extrai um ZIP, mesmo com outra extensão"],
];

/** Shown to the player as it is. */
class TerminalFailure extends Error {}

type Place = { kind: "volumes" } | { kind: "entry"; entry: VirtualEntry; path: string };

/** Interprets a few commands with the game's own services. It never runs code. */
export function createTerminal({
  vfs,
  investigation,
  challenge = () => Promise.resolve(true),
}: {
  vfs: Vfs;
  investigation: Pick<Investigation, "analyzed" | "opened" | "copy" | "extract">;
  challenge?: Challenge;
}): Terminal {
  let current = HOME;
  const history: string[] = [];

  function need<T>(result: Result<T, { code: InvestigationErrorCode }>, subject = ""): T {
    if (result.ok) return result.value;
    const { title, body } = investigationErrorMessages[result.error.code];
    throw new TerminalFailure(`${subject === "" ? "" : `${subject}: `}${title}. ${body}`);
  }

  function usage(command: string): never {
    const line = help.find(([text]) => text.split(" ")[0] === command)?.[0] ?? command;
    throw new TerminalFailure(`Uso: ${line}`);
  }

  async function earn(...args: Parameters<Challenge>): Promise<void> {
    if (!(await challenge(...args))) throw new TerminalFailure("Cancelado.");
  }

  const volumes = async (): Promise<Volume[]> => need(await vfs.volumes());

  function absolute(path: string): string {
    const full = path.startsWith("~")
      ? HOME + path.slice(1)
      : path.startsWith("/")
        ? path
        : `${current}/${path}`;
    const parts: string[] = [];
    for (const part of full.normalize("NFC").split("/")) {
      if (part === "..") parts.pop();
      else if (part !== "" && part !== ".") parts.push(part);
    }
    return `/${parts.join("/")}`;
  }

  async function locate(path: string): Promise<Place> {
    const full = absolute(path);
    if (full === "/") return { kind: "volumes" };
    const [, name, ...rest] = full.split("/");
    const volume = (await volumes()).find((one) => one.name === name);
    if (!volume) return need({ ok: false, error: { code: "NOT_FOUND" } }, path);
    const entry = need(await vfs.resolvePath(volume.id, rest.join("/")), path);
    return { kind: "entry", entry, path: full };
  }

  async function locateEntry(path: string): Promise<{ entry: VirtualEntry; path: string }> {
    const place = await locate(path);
    if (place.kind === "volumes") return need({ ok: false, error: { code: "WRONG_KIND" } }, path);
    return place;
  }

  async function locateFile(path: string): Promise<VirtualFile> {
    const { entry } = await locateEntry(path);
    return entry.kind === "file"
      ? entry
      : need({ ok: false, error: { code: "WRONG_KIND" } }, path);
  }

  async function locateDirectory(path: string): Promise<VirtualDirectory> {
    const { entry } = await locateEntry(path);
    return entry.kind === "directory"
      ? entry
      : need({ ok: false, error: { code: "WRONG_KIND" } }, path);
  }

  /** The folder and the new name in a path whose last part may not exist. */
  async function locateNew(path: string): Promise<{ parent: VirtualDirectory; name: string }> {
    const full = absolute(path);
    const cut = full.lastIndexOf("/");
    return { parent: await locateDirectory(full.slice(0, cut) || "/"), name: full.slice(cut + 1) };
  }

  async function pathOf(entry: VirtualEntry): Promise<string> {
    const volume = (await volumes()).find(({ id }) => id === entry.volumeId);
    const above = need(await vfs.ancestors(entry.id)).slice(1);
    const own = entry.parentId === null ? [] : [entry.name];
    return ["", volume?.name ?? "", ...above.map(({ name }) => name), ...own].join("/");
  }

  const zoneOf = async (entry: VirtualEntry) =>
    (await volumes()).find(({ id }) => id === entry.volumeId)?.timeZone;

  const byName = (entries: VirtualEntry[]) =>
    entries.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  async function filesInside(entry: VirtualEntry): Promise<VirtualFile[]> {
    if (entry.kind === "file") return [entry];
    const files: VirtualFile[] = [];
    for (const child of byName(need(await vfs.list(entry.id)))) {
      files.push(...(await filesInside(child)));
    }
    return files;
  }

  async function search(entry: VirtualEntry, wanted: string): Promise<VirtualEntry[]> {
    const found = foldText(entry.name).includes(wanted) ? [entry] : [];
    if (entry.kind === "file") return found;
    for (const child of byName(need(await vfs.list(entry.id)))) {
      found.push(...(await search(child, wanted)));
    }
    return found;
  }

  /** Separates "-a", "-la" and the like from the rest. */
  function splitFlags(args: string[], known: string, command: string) {
    const flags = new Set<string>();
    const rest: string[] = [];
    for (const arg of args) {
      if (!/^-[a-z]+$/.test(arg)) {
        rest.push(arg);
        continue;
      }
      for (const flag of arg.slice(1)) {
        if (!known.includes(flag)) usage(command);
        flags.add(flag);
      }
    }
    return { flags, rest };
  }

  function only(args: string[], command: string): string {
    const [first, ...extra] = args;
    return first === undefined || extra.length > 0 ? usage(command) : first;
  }

  type Output = string | Uint8Array;
  const commands: Record<string, (args: string[]) => Promise<Output>> = {
    help: () => {
      const width = Math.max(...help.map(([command]) => command.length));
      const lines = help.map(([command, text]) => `${command.padEnd(width)}  ${text}`);
      return Promise.resolve(
        [...lines, "", "Use aspas em nomes com espaço, e > para salvar a saída em um arquivo."].join(
          "\n",
        ),
      );
    },

    pwd: () => Promise.resolve(current),

    history: () =>
      Promise.resolve(history.map((line, index) => `${String(index + 1)}  ${line}`).join("\n")),

    ls: async (args) => {
      const { flags, rest } = splitFlags(args, "al", "ls");
      if (rest.length > 1) usage("ls");
      const place = await locate(rest[0] ?? ".");
      if (place.kind === "volumes") {
        return (await volumes()).map(({ name }) => `${name}/`).join("\n");
      }
      const { entry } = place;
      const zone = await zoneOf(entry);
      const all = entry.kind === "file" ? [entry] : byName(need(await vfs.list(entry.id)));
      return all
        .filter(({ isHidden }) => entry.kind === "file" || !isHidden || flags.has("a"))
        .map((one) => {
          const name = one.kind === "directory" ? `${one.name}/` : one.name;
          if (!flags.has("l")) return name;
          const size = one.kind === "file" ? String(one.size) : "-";
          return `${size.padStart(10)}  ${formatDateTime(one.modifiedAt, zone)}  ${name}`;
        })
        .join("\n");
    },

    cd: async (args) => {
      const path = args.length === 0 ? "~" : only(args, "cd");
      const place = await locate(path);
      if (place.kind === "volumes") current = "/";
      else if (place.entry.kind === "directory") current = place.path;
      else need({ ok: false, error: { code: "WRONG_KIND" } }, path);
      return "";
    },

    cat: async (args) => {
      const file = await locateFile(only(args, "cat"));
      const bytes = need(await vfs.read(file.id));
      await investigation.opened(file.id);
      return bytes;
    },

    stat: async (args) => {
      const { entry, path } = await locateEntry(only(args, "stat"));
      const zone = await zoneOf(entry);
      return [
        `Caminho: ${path}`,
        `Tipo: ${entry.kind === "file" ? "arquivo" : "pasta"}`,
        ...(entry.kind === "file" ? [`Tamanho: ${String(entry.size)} bytes`] : []),
        `Criado: ${formatDateTime(entry.createdAt, zone)}`,
        `Modificado: ${formatDateTime(entry.modifiedAt, zone)}`,
        ...(entry.accessedAt ? [`Acessado: ${formatDateTime(entry.accessedAt, zone)}`] : []),
        ...(zone ? [`Fuso horário: ${zone}`] : []),
        ...(entry.isHidden ? ["Oculto: sim"] : []),
      ].join("\n");
    },

    find: async (args) => {
      const [first, second, ...extra] = args;
      if (first === undefined || extra.length > 0) return usage("find");
      const wanted = foldText(second ?? first);
      const place = await locate(second === undefined ? "." : first);
      const starts =
        place.kind === "entry"
          ? [place.entry]
          : await Promise.all((await volumes()).map(async ({ rootId }) => need(await vfs.get(rootId))));
      const found: VirtualEntry[] = [];
      for (const start of starts) found.push(...(await search(start, wanted)));
      return (await Promise.all(found.map(pathOf))).join("\n");
    },

    grep: async (args) => {
      const [text, path, ...extra] = args;
      if (!text || path === undefined || extra.length > 0) return usage("grep");
      const { entry } = await locateEntry(path);
      const lines: string[] = [];
      for (const file of await filesInside(entry)) {
        const bytes = need(await vfs.read(file.id));
        const content = decodeText(bytes);
        const found = content.split(/\r?\n/).filter((line) => foldText(line).includes(foldText(text)));
        if (found.length === 0) continue;
        const where = await pathOf(file);
        // As the real one does: lines of binary files would fill the screen with noise.
        if (bytes.includes(0)) {
          lines.push(`${where}: arquivo binário com o texto. Use strings para ver.`);
          continue;
        }
        await investigation.opened(file.id);
        lines.push(...found.map((line) => (entry.kind === "file" ? line : `${where}: ${line}`)));
      }
      return lines.join("\n");
    },

    file: async (args) => {
      const file = await locateFile(only(args, "file"));
      const bytes = need(await vfs.read(file.id));
      await investigation.analyzed(file.id, "signature");
      return `${file.name}: ${describeType(file.name, bytes)}`;
    },

    pdftotext: async (args) => {
      const file = await locateFile(only(args, "pdftotext"));
      const text = await readPdfText(need(await vfs.read(file.id)));
      if (text === null) throw new TerminalFailure(`${file.name}: não é um PDF que se possa ler.`);
      await investigation.opened(file.id);
      return text;
    },

    strings: async (args) => {
      const file = await locateFile(only(args, "strings"));
      const bytes = need(await vfs.read(file.id));
      await investigation.analyzed(file.id, "strings");
      return findStrings(bytes)
        .map(({ text }) => text)
        .join("\n");
    },

    xxd: async (args) => {
      let start = 0;
      let length = Infinity;
      const rest: string[] = [];
      for (let index = 0; index < args.length; index += 1) {
        const arg = args[index] ?? "";
        if (arg !== "-s" && arg !== "-l") {
          rest.push(arg);
          continue;
        }
        index += 1;
        const value = parseOffset(args[index] ?? "") ?? usage("xxd");
        if (arg === "-s") start = value;
        else length = value;
      }
      const file = await locateFile(only(rest, "xxd"));
      const bytes = need(await vfs.read(file.id));
      await investigation.analyzed(file.id, "hex");
      const end = Math.min(bytes.length, start + length);
      const shown = bytes.subarray(0, Math.min(end, start + XXD_LIMIT));
      const lines: string[] = [];
      for (let offset = start; offset < shown.length; offset += ROW_BYTES) {
        lines.push(formatRow(shown, offset));
      }
      if (end > shown.length) lines.push("Saída limitada. Use -s e -l para ver outra parte.");
      return lines.join("\n");
    },

    sha256sum: async (args) => {
      const path = only(args, "sha256sum");
      const file = await locateFile(path);
      const hash = await sha256(need(await vfs.read(file.id)));
      await investigation.analyzed(file.id, "hash");
      return `${hash}  ${path}`;
    },

    exif: async (args) => {
      const file = await locateFile(only(args, "exif"));
      const fields = await readMetadata(need(await vfs.read(file.id)));
      await investigation.analyzed(file.id, "metadata");
      return (
        fields.map(({ name, value }) => `${name}: ${value}`).join("\n") ||
        "Nenhum dado embutido foi encontrado."
      );
    },

    base64: async (args) => {
      const { flags, rest } = splitFlags(args, "d", "base64");
      if (!flags.has("d")) usage("base64");
      const file = await locateFile(only(rest, "base64"));
      const bytes = need(await vfs.read(file.id));
      const decoded = decodeSteps(bytes, [{ codec: "base64" }]);
      if (!decoded.ok) throw new TerminalFailure("O conteúdo não é Base64.");
      await earn("decode", bytes);
      await investigation.analyzed(file.id, "decoder");
      return decoded.value;
    },

    cp: async (args) => {
      const [from, to, ...extra] = args;
      if (from === undefined || to === undefined || extra.length > 0) return usage("cp");
      const { entry } = await locateEntry(from);
      const target = await locate(to).catch((error: unknown) => {
        if (error instanceof TerminalFailure) return null;
        throw error;
      });
      const into =
        target?.kind === "entry" && target.entry.kind === "directory"
          ? { parent: target.entry, name: entry.name }
          : await locateNew(to);
      const copied = need(await investigation.copy(entry.id, into.parent.id, into.name), to);
      return `Copiado para ${await pathOf(copied)}`;
    },

    mkdir: async (args) => {
      const path = only(args, "mkdir");
      const { parent, name } = await locateNew(path);
      need(await vfs.createDirectory(parent.id, name), path);
      return "";
    },

    rm: async (args) => {
      const path = only(args, "rm");
      const { entry } = await locateEntry(path);
      need(await vfs.trash(entry.id), path);
      return `${entry.name} foi para a lixeira.`;
    },

    unzip: async (args) => {
      const path = only(args, "unzip");
      const file = await locateFile(path);
      const bytes = need(await vfs.read(file.id), path);
      // Nothing to earn in a file that will only give an error.
      if (extractZip(bytes).ok) await earn("extract", bytes);
      const directory = need(await investigation.extract(file.id), path);
      return `Extraído em ${await pathOf(directory)}`;
    },
  };

  async function save(path: string, output: Output): Promise<string> {
    const { parent, name } = await locateNew(path);
    const bytes =
      typeof output === "string"
        ? new TextEncoder().encode(output === "" ? "" : `${output}\n`)
        : output;
    const holder = need(await vfs.list(parent.id)).find((entry) => entry.name === name);
    if (holder) need(await vfs.write(holder.id, bytes), path);
    else need(await vfs.createFile(parent.id, name, bytes), path);
    return `Salvo em ${absolute(path)}`;
  }

  async function execute(line: string): Promise<TerminalReply> {
    const parsed = parseLine(line);
    if (!parsed.ok) throw new TerminalFailure(parsed.error);
    const [name = "", ...args] = parsed.words;
    if (name === "clear") return { output: "", clears: true };
    const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
    if (!command) {
      throw new TerminalFailure(`${name}: comando não encontrado. Digite help para ver a lista.`);
    }
    const output = await command(args);
    if (parsed.output !== undefined) return { output: await save(parsed.output, output) };
    if (typeof output === "string") return { output };
    if (output.includes(0)) {
      throw new TerminalFailure("O conteúdo não é texto. Use file, strings ou xxd.");
    }
    return { output: decodeText(output).replace(/\n$/, "") };
  }

  return {
    cwd: () => current,

    run: async (line) => {
      if (line.trim() === "") return { output: "" };
      history.push(line);
      try {
        return await execute(line);
      } catch (error) {
        if (error instanceof TerminalFailure) return { output: error.message, isError: true };
        throw error;
      }
    },

    complete: async (line) => {
      const tokens = tokenize(line);
      const last = tokens.at(-1);
      const isNewWord = !last || last.isRedirect || (/\s$/.test(line) && !last.isOpen);
      const word = isNewWord ? "" : last.text;
      const start = isNewWord ? line.length : last.start;
      let options: { name: string; isFinal: boolean }[];
      let folder = "";
      if (tokens.length === 0 || (tokens.length === 1 && !isNewWord)) {
        options = [...Object.keys(commands), "clear"].map((name) => ({ name, isFinal: true }));
      } else {
        folder = word.slice(0, word.lastIndexOf("/") + 1);
        const place = await locate(folder === "" ? "." : folder).catch(() => null);
        if (place?.kind === "volumes") {
          options = (await volumes()).map(({ name }) => ({ name: `${name}/`, isFinal: false }));
        } else {
          const inside = place?.entry.kind === "directory" ? await vfs.list(place.entry.id) : null;
          options = (inside?.ok ? inside.value : []).map(({ name, kind }) =>
            kind === "directory" ? { name: `${name}/`, isFinal: false } : { name, isFinal: true },
          );
        }
      }
      const typed = foldText(word.slice(folder.length));
      const matching = options
        .filter(({ name }) => foldText(name).startsWith(typed))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      const [first] = matching;
      if (!first) return { line, options: [] };
      let shared = first.name;
      for (const { name } of matching) {
        while (!name.startsWith(shared)) shared = shared.slice(0, -1);
      }
      if (shared.length < typed.length) shared = word.slice(folder.length);
      const isDone = matching.length === 1 && first.isFinal;
      let completed = quote(folder + shared);
      // An open quote lets the player go on typing inside the folder.
      if (!isDone && completed.endsWith('"')) completed = completed.slice(0, -1);
      return {
        line: `${line.slice(0, start)}${completed}${isDone ? " " : ""}`,
        options: matching.length > 1 ? matching.map(({ name }) => name) : [],
      };
    },
  };
}
