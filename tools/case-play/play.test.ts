import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { createPlayer, type Player } from "./play.ts";

const fixture = new Uint8Array(
  await readFile(new URL("../../fixtures/smoke-case/smoke-case.mystery", import.meta.url)),
);
const laptop = "/Notebook de teste/Documentos";
const caseFolder = "/Estação de trabalho/Casos/Caso de teste";

async function play(player: Player, ...commands: string[][]) {
  let output = "";
  for (const command of commands) ({ output } = await player.run(command));
  return output;
}

describe("looking around", () => {
  let player: Player;
  beforeAll(async () => {
    player = await createPlayer(fixture);
  });

  it.each<[string[], string | RegExp]>([
    [["briefing"], "Este caso verifica a plataforma."],
    [["briefing"], "Pessoa Um"],
    [["ls"], "/Notebook de teste (somente leitura)"],
    [["ls", laptop], /foto\.jpg.*01\/03\/2026, 10:00/],
    [["ls", "/Notebook de teste"], /\.oculto\.txt.*\[oculto\]/],
    [["cat", `${laptop}/leia-me.txt`], "Arquivo de texto de teste."],
    [["cat", `${laptop}/foto.jpg`], "não é texto"],
    [["search", "TABELA"], `${laptop}/tabela.csv`],
    [["search", "7788"], /^mail \d+: .*7788/],
    [["search", "portao azul"], /^chats 1: .*portão azul/],
    [["meta", `${laptop}/foto.jpg`], "DateTimeOriginal: 2026:02:27 22:41:09"],
    [["questions"], "2. Qual é o código do arquivo protegido?"],
    [["mail"], "2. [Notebook de teste, Enviados] Pessoa Dois <dois@teste.example>: Re: Planilha"],
    [["mail", "1"], `Anexo: ${laptop}/tabela.csv`],
    [["chats"], "1. Pessoa Um (Notebook de teste)"],
    [["chats", "1"], "2. 28/02/2026, 08:15 Pessoa Dois: Encontro às 15h no portão azul."],
    [["collect", "mail", "2"], "Re: Planilha de teste"],
    [["collect", "chat", "1", "2"], "Pessoa Dois: Encontro"],
    [["terminal", `file ${laptop.replaceAll(" ", "\\ ")}/imagem.jpg`], "Arquivo ZIP (não combina"],
    [["decode", "T2zDoQ==", "base64"], "Olá"],
    [["decode", "R2o=", "base64", "caesar:2"], "Eh"],
    [["decode", "%", "base64"], "Step 1: BAD_INPUT"],
    [["decode", "a", "rot"], "Commands:"],
    [["mail", "9"], "Commands:"],
    [["cat", "/Notebook de teste/nada"], "Item não encontrado"],
    [["extract", `${laptop}/leia-me.txt`], "Não há nada para extrair"],
    [["dance"], "Commands:"],
    [["cat"], "Commands:"],
  ])("%j", async (command, expected) => {
    expect(await play(player, command)).toMatch(
      expected instanceof RegExp ? expected : new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
  });

  it("does not show devices the player has not received", async () => {
    expect(await play(player, ["ls"])).not.toContain("Pen drive");
  });

  it("gives images as files to look at", async () => {
    const { file } = await player.run(["view", `${laptop}/foto.jpg`]);
    expect(file?.name).toBe("foto.jpg");
    expect(file?.bytes.length).toBeGreaterThan(1000);
  });
});

const solution = [
  ["extract", `${laptop}/imagem.jpg`],
  ["unlock", `${caseFolder}/imagem/interno/segredo.cofre`, "aguia 7"],
  ["collect", `${laptop}/leia-me.txt`],
  ["collect", `${caseFolder}/imagem/interno/codigo.txt`],
  ["answer", "1", "2"],
  ["attach", "1", "1"],
  ["answer", "2", "AB-1234"],
  ["attach", "2", "2"],
];

describe("solving", () => {
  it("reaches the proven ending with the interface's own actions", async () => {
    const player = await createPlayer(fixture);
    await play(player, ...solution);
    expect(await play(player, ["evidence"])).toContain("imagem.jpg → segredo.cofre → codigo.txt");
    expect(await play(player, ["check"])).toBe(
      "Quesito 3: sem resposta.\nQuesito 4: sem resposta.",
    );
    const failed = await play(player, ["submit"]);
    expect(failed).toContain("não se confirma");
    expect(failed).not.toMatch(/Quesito|Final|O que aconteceu/);
    const output = await play(player, ["giveup"]);
    expect(output).toContain("O que aconteceu:\nA opção certa é a B.");
    expect(output).toContain("Versão comprovada do final certo.");
    expect(output).toContain("Quesito 1: Comprovado");
    expect(output).toContain("Quesito 3: Não confirmado");
  });

  it("checks two questions together, and the ending answers to the decisions", async () => {
    const player = await createPlayer(fixture);
    await play(player, ...solution.slice(0, 4), ["answer", "1", "1"], ["attach", "1", "1"]);
    expect(await play(player, ["together", "1"])).toBe("falta resposta ou evidência");
    await play(player, ["answer", "2", "1234"], ["attach", "2", "1"]);
    expect(await play(player, ["together", "2"])).toBe("O conjunto não se sustenta.");
    expect(await play(player, ["together", "2"])).toContain("mude uma resposta");
    await play(player, ["answer", "1", "2"], ["attach", "2", "2"]);
    expect(await play(player, ["together", "1"])).toBe("O conjunto se sustenta.");
    expect(await play(player, ["decide", "2", "1"])).toBe("Incluir no laudo");
    expect(await play(player, ["questions"])).toContain("1) Incluir no laudo (escolhida)");
    expect(await play(player, ["giveup"])).toContain("A anotação pessoal ficou pública.");
  });

  it("tells what the case answers to an action", async () => {
    const player = await createPlayer(fixture);
    const output = await play(player, ...solution.slice(0, 2));
    expect(output).toContain("[Novo dispositivo] Pen drive de teste");
    expect(await play(player, ["ls"])).toContain("Pen drive");
    expect(await play(player, ["mail", "1"])).toContain("Anexo: /Pen drive de teste/etiqueta.txt");
    expect(await play(player, ["questions"])).toContain("4. O que está escrito");
    expect(await play(player, ["cat", "/Pen drive de teste/etiqueta.txt"])).toContain(
      "[Novo dispositivo] Celular de teste",
    );
    expect(await play(player, ["chats"])).toContain(
      "2. Pessoa Dois (Celular de teste, a mesma conversa que 1)",
    );
  });

  it("reacts to the contradiction that matters", async () => {
    const player = await createPlayer(fixture);
    for (const name of ["leia-me.txt", "foto.jpg", "tabela.csv"]) {
      await play(player, ["collect", `${laptop}/${name}`]);
    }
    expect(await play(player, ["contradict", "1", "3"])).toBe("Anotado no quadro.");
    expect(await play(player, ["contradict", "1", "1"])).toContain("Commands:");
    expect(await play(player, ["contradict", "2", "1"])).toContain("[Contradição de teste]");
  });

  it("says only that a wrong password did not work, and does not save the attempt", async () => {
    const player = await createPlayer(fixture);
    await play(player, ["extract", `${laptop}/imagem.jpg`]);
    const attempt = ["unlock", `${caseFolder}/imagem/interno/segredo.cofre`, "errada"];
    expect(await player.run(attempt)).toEqual({
      output: "O arquivo não abriu: Essa senha não funcionou.",
      isChange: false,
    });
  });

  it("marks what must be replayed to continue later", async () => {
    const player = await createPlayer(fixture);
    const changes = [];
    for (const command of [["ls"], ...solution, ["check"]]) {
      const { isChange } = await player.run(command);
      if (isChange) changes.push(command);
    }
    expect(changes).toEqual(solution);
    const again = await createPlayer(fixture);
    await play(again, ...changes);
    expect(await play(again, ["giveup"])).toContain("Versão comprovada");
  });

  it("refuses answers and evidence that do not exist", async () => {
    const player = await createPlayer(fixture);
    expect(await play(player, ["answer", "9", "1"])).toContain("Commands:");
    expect(await play(player, ["answer", "1", "7"])).toContain("Use the option numbers");
    expect(await play(player, ["answer", "3", "ontem"])).toContain("2026-01-31T14:05");
    expect(await play(player, ["attach", "1", "4"])).toContain("No such evidence");
  });
});

it("confirms sheets when all of the group is right", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["sheets"])).output).toContain("1. Quem estava com a câmera? [-, -]");
  await player.run(["identify", "1", "1", "1"]);
  await player.run(["identify", "2", "2", "2"]);
  expect((await player.run(["identify", "3", "3", "1"])).output).toBe("Anotado na ficha.");
  expect((await player.run(["identify", "3", "3", "3"])).output).toContain("[Fichas confirmadas]");
  expect((await player.run(["sheets"])).output).toContain("3. Quem falta? [Pessoa Três, Não aparece] CONFIRMADA");
});

it("hears a person and shows a proof", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["ask", "1", "1"])).output).toContain("1. Não recebi tabela nenhuma.");
  await player.run(["collect", "mail", "2"]);
  const shown = (await player.run(["show", "1", "1", "1"])).output;
  expect(shown).toContain("3. Está bem, eu recebi.");
  expect(shown).toContain("2) Qual era o número do pedido?");
  expect((await player.run(["collect", "statement", "1", "1"])).output).toContain("Evidência 2");
});

it("sends an official request", async () => {
  const player = await createPlayer(fixture);
  await player.run(["collect", "mail", "1"]);
  await player.run(["collect", "mail", "2"]);
  expect((await player.run(["request", "1", "1"])).output).toBe("Pedido negado.");
  expect((await player.run(["request", "1", "1,2"])).output).toContain("[Registro de teste]");
  expect((await player.run(["requests"])).output).toContain("Evidências 1, 2: ACEITO.");
});

it("searches and opens pages", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["web", "portao", "azul"])).output).toContain("Portão azul <paginas.example/portao>");
  expect((await player.run(["web", "reservada"])).output).toBe("Nada encontrado.");
  expect((await player.run(["open", "paginas.example/reservada"])).output).toContain("não aparece na busca");
  expect((await player.run(["collect", "page", "paginas.example/reservada"])).output).toContain(
    "Evidência 1: Página reservada",
  );
});

it("searches the archive and reads what devices registered", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["archive"])).output).toContain("1. Veículos de teste [Placa, Cor");
  expect((await player.run(["archive", "1", "TST"])).output).toBe("24 registros.");
  expect((await player.run(["archive", "1", "-", "-", "pessoa"])).output).toContain("Pessoa Três");
  expect((await player.run(["collect", "record", "1", "-", "-", "pessoa"])).output).toContain("Evidência 1");
  expect((await player.run(["traces", "1"])).output).toContain("01/03/2026, 10:10  paginas.example");
  expect((await player.run(["collect", "trace", "2", "1"])).output).toContain("PD55-0001");
});

it("recovers deleted files", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["deleted"])).output).toContain("pedaço 1: mina aqui");
  expect((await player.run(["recover", "1", "1", "2", "3"])).output).toContain("não se encaixam");
  expect((await player.run(["recover", "1", "2", "3", "1"])).output).toContain("sequência.txt está");
  expect((await player.run(["recover", "2"])).output).toContain("incompleto.txt está");
});

it("measures the map", async () => {
  const player = await createPlayer(fixture);
  expect((await player.run(["map"])).output).toContain("Estação de teste (-3.0957");
  const { output } = await player.run(["map", "Biblioteca de teste", "Estação de teste"]);
  expect(output).toContain("1,71 km");
  expect(output).toContain("A pé: 21 min");
});
