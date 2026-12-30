import { expect, it } from "vitest";
import { applications } from "../applications/registry.ts";
import { findTools } from "./tool-finder.ts";

const listed = applications.filter(({ isListed }) => isListed);
const first = (query: string) => findTools(listed, query)[0]?.title;

it.each([
  ["senha", "Cofre"],
  ["abrir arquivo com senha", "Cofre"],
  ["quando a foto foi tirada", "Metadados"],
  ["arquivos apagados", "Recuperador"],
  ["texto embaralhado", "Decodificador"],
  ["base64", "Decodificador"],
  ["arquivo não abre", "Visualizador hexadecimal"],
  ["placa do carro", "Arquivo policial"],
  ["falar com suspeito", "Interrogatório"],
  ["COMPARAR dois contratos", "Comparador"],
  ["anotar", "Bloco de notas"],
  ["ligar pistas", "Quadro"],
  ["estou perdido", "Dicas"],
  ["hash", "Calculadora de hash"],
  ["ler conversas", "Mensagens"],
  ["responder perguntas", "Laudo pericial"],
  ["volume da música", "Configurações"],
])("%s leads to %s", (query, title) => {
  expect(first(query)).toBe(title);
});

it("puts a name before what other tools say about it", () => {
  expect(first("mapa")).toBe("Mapa");
  expect(first("busca")).toBe("Busca");
  expect(first("evid")).toBe("Evidências");
});

it("finds nothing for what no tool does, and everything for nothing typed", () => {
  expect(findTools(listed, "xyzzy")).toEqual([]);
  expect(findTools(listed, "  ")).toEqual(listed);
  // Words that any sentence has do not choose a tool.
  expect(findTools(listed, "o que")).toEqual([]);
});
