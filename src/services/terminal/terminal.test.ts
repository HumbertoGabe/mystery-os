import "fake-indexeddb/auto";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../../tools/case-builder/build.ts";
import { createCases } from "../../case-engine/cases.ts";
import { openDatabase, type MysteryDatabase } from "../../storage/database.ts";
import { sha256 } from "../crypto/hash.ts";
import { createInvestigation } from "../evidence/investigation.ts";
import { createVfs, type Vfs } from "../vfs/vfs.ts";
import { parseLine, quote } from "./parse.ts";
import { createTerminal, type Terminal } from "./terminal.ts";

const packed = await buildCase(source, { kdfIterations: 1 });
const docs = '"/Notebook de teste/Documentos"';
let db: MysteryDatabase;
let vfs: Vfs;
let terminal: Terminal;
let count = 0;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`terminal-${String(count)}`);
  vfs = createVfs(db);
  const cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open("smoke-case");
  terminal = createTerminal({ vfs, investigation: createInvestigation(db, vfs, { take: () => 0 }) });
});

async function run(...lines: string[]): Promise<string> {
  let output = "";
  for (const line of lines) ({ output } = await terminal.run(line));
  return output;
}

describe("parsing", () => {
  it.each([
    ['cat "a b.txt"', ["cat", "a b.txt"]],
    ["cat a\\ b.txt  'c \"d'", ["cat", "a b.txt", 'c "d']],
    ['cat ""', ["cat", ""]],
  ])("%s", (line, words) => {
    expect(parseLine(line)).toEqual({ ok: true, words });
  });

  it("reads the output file, and refuses what it does not know", () => {
    expect(parseLine('ls -l>"x y"')).toEqual({ ok: true, words: ["ls", "-l"], output: "x y" });
    for (const line of ['cat "a', "ls >", "> a", "ls > a b", "ls > a > b"]) {
      expect(parseLine(line).ok).toBe(false);
    }
  });

  it("reads back every quoted word", async () => {
    await fc.assert(
      fc.property(fc.array(fc.string({ unit: "grapheme" }), { minLength: 1 }), (words) => {
        expect(parseLine(words.map(quote).join(" "))).toEqual({ ok: true, words });
      }),
    );
  });
});

describe("commands", () => {
  it.each([
    ["ls /", "Notebook de teste/"],
    ['ls "/Notebook de teste"', "Documentos/"],
    ['ls -la "/Notebook de teste"', ".oculto.txt"],
    [`ls -l ${docs}`, "01/03/2026, 10:00  foto.jpg"],
    [`cat ${docs}/leia-me.txt`, "Arquivo de texto de teste."],
    [`cat ${docs}/foto.jpg`, "não é texto"],
    [`stat ${docs}/foto.jpg`, "Fuso horário: America/Manaus"],
    ["find / LEIA", "/Notebook de teste/Documentos/leia-me.txt"],
    ['grep "arquivo de" "/Notebook de teste"', "leia-me.txt: Arquivo de texto de teste."],
    [`file ${docs}/imagem.jpg`, "Arquivo ZIP (não combina com a extensão)"],
    [`file ${docs}/leia-me.txt`, "leia-me.txt: Texto"],
    [`strings ${docs}/imagem.jpg`, "leia.txt"],
    [`pdftotext ${docs}/relatorio.pdf`, "Codigo coberto: KX-31\n\nSegunda pagina"],
    [`pdftotext ${docs}/foto.jpg`, "não é um PDF"],
    [`exif ${docs}/relatorio.pdf`, "CreationDate: 2026-02-26 10:15:00 -04:00"],
    [`xxd -l 16 ${docs}/imagem.jpg`, "00000000: 504b 0304"],
    [`exif ${docs}/foto.jpg`, "DateTimeOriginal: 2026:02:27 22:41:09"],
    ["cat nada.txt", "nada.txt: Item não encontrado."],
    ["dance", "comando não encontrado"],
    ["constructor", "comando não encontrado"],
    ["ls -z", "Uso: ls"],
    [`rm ${docs}/foto.jpg`, "Somente leitura"],
    [`mkdir ${docs}/nova`, "Somente leitura"],
    [`ls > ${docs}/lista.txt`, "Somente leitura"],
    ["rm ..", "Não é possível mudar"],
    ["help", "sha256sum <arquivo>"],
  ])("%s", async (line, expected) => {
    expect(await run(line)).toContain(expected);
  });

  it("does not list hidden items without being asked", async () => {
    expect(await run('ls "/Notebook de teste"')).not.toContain("oculto");
  });

  it("moves between folders", async () => {
    expect(terminal.cwd()).toBe("/Estação de trabalho/Documentos");
    await run('cd "/Notebook de teste"', "cd Documentos");
    expect(terminal.cwd()).toBe("/Notebook de teste/Documentos");
    await run("cd ../..");
    expect(terminal.cwd()).toBe("/");
    await run("cd");
    expect(terminal.cwd()).toBe("/Estação de trabalho/Documentos");
    expect(await run("cd nada")).toContain("não encontrado");
    expect(await run("history")).toContain('1  cd "/Notebook de teste"');
  });

  it("copies, saves output, decodes and deletes in the workstation", async () => {
    expect(await run("mkdir provas", `cp ${docs}/foto.jpg provas`)).toBe(
      "Copiado para /Estação de trabalho/Documentos/provas/foto.jpg",
    );
    expect(await run(`cp ${docs}/leia-me.txt outro.txt`, "cat outro.txt")).toBe(
      "Arquivo de texto de teste.",
    );
    expect(await run("ls -l provas > lista.txt", "cat lista.txt")).toContain("foto.jpg");
    expect(await run("pwd > lista.txt", "cat lista.txt")).toBe("/Estação de trabalho/Documentos");
    expect(await run("rm lista.txt", "ls")).toBe("outro.txt\nprovas/");
    const { id } = await db.entries.filter(({ name }) => name === "outro.txt").first().then((entry) => {
      if (!entry) throw new Error("no file");
      return entry;
    });
    await vfs.write(id, new TextEncoder().encode("T2zDoQ=="));
    expect(await run("base64 -d outro.txt")).toBe("Olá");
    expect(await run("base64 -d outro.txt > b.txt", "cat b.txt")).toBe("Olá");
    expect(await run("base64 -d b.txt")).toBe("O conteúdo não é Base64.");
  });

  it("extracts and decodes only after the challenge", async () => {
    const asked: string[] = [];
    let answer = false;
    terminal = createTerminal({
      vfs,
      investigation: createInvestigation(db, vfs, { take: () => 0 }),
      challenge: (kind) => {
        asked.push(kind);
        return Promise.resolve(answer);
      },
    });
    expect(await run(`unzip ${docs}/imagem.jpg`)).toBe("Cancelado.");
    // Nothing to extract, so nothing to earn.
    await run(`unzip ${docs}/leia-me.txt`, `base64 -d ${docs}/leia-me.txt`);
    expect(asked).toEqual(["extract"]);
    answer = true;
    expect(await run(`unzip ${docs}/imagem.jpg`)).toContain("Extraído em");
  });

  it("extracts into the case folder", async () => {
    expect(await run(`unzip ${docs}/imagem.jpg`)).toBe(
      "Extraído em /Estação de trabalho/Casos/Caso de teste/imagem",
    );
  });

  it("gives the real hash, and records what the other tools record", async () => {
    const file = await db.entries.get("smoke-case:f-0006");
    const bytes = await vfs.read(file?.id ?? "");
    if (!bytes.ok) throw new Error("no bytes");
    expect(await run(`sha256sum ${docs}/foto.jpg`)).toContain(await sha256(bytes.value));
    await run(`xxd ${docs}/foto.jpg`, `file ${docs}/foto.jpg`, `strings ${docs}/foto.jpg`);
    await run(`exif ${docs}/foto.jpg`, `cat ${docs}/leia-me.txt`);
    const log = await db.actions.toArray();
    expect(log.map(({ itemId, tool }) => `${itemId} ${tool ?? ""}`)).toEqual([
      "f-0006 hash",
      "f-0006 hex",
      "f-0006 signature",
      "f-0006 strings",
      "f-0006 metadata",
    ]);
    expect((await db.progress.get("smoke-case"))?.openedIds).toEqual(["f-0002"]);
  });
});

describe("completion", () => {
  it.each([
    ["sha", "sha256sum ", 0],
    ["c", "c", 4],
    ["cat /note", 'cat "/Notebook de teste/', 0],
    ['cat "/Notebook de teste/doc', 'cat "/Notebook de teste/Documentos/', 0],
    ['cat "/Notebook de teste/Documentos/f', 'cat "/Notebook de teste/Documentos/foto.jpg" ', 0],
    ["cat xyz", "cat xyz", 0],
  ])("%s", async (line, completed, options) => {
    const result = await terminal.complete(line);
    expect(result.line).toBe(completed);
    expect(result.options).toHaveLength(options);
  });
});
