import type { Board, Card, Link, LinkKind, Mark } from "../../services/board/board.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";

export const markLabels: Record<Mark, string> = {
  none: "Nenhuma ainda",
  suspect: "Sob suspeita",
  victim: "Vítima",
  witness: "Testemunha",
  cleared: "Fora de suspeita",
};

export const kindLabels: Record<LinkKind, string> = {
  known: "Tenho certeza",
  suspected: "Só desconfio",
  contradiction: "Não combinam",
};

/** Ready answers, which the player may also replace with their own words. */
export const relationsOfPeople = [
  "Família",
  "Casal",
  "Amizade",
  "Trabalho",
  "Vizinhança",
  "Dinheiro",
  "Conflito",
  "Segredo",
];
export const relationsOfThings = [
  "Pertence a",
  "Aparece em",
  "Escreveu",
  "Recebeu",
  "Prova",
  "Desmente",
];

export type EvidenceById = ReadonlyMap<string, EvidenceItem>;

export function titleOf(card: Card, evidence: EvidenceById): string {
  if (card.kind === "person") return card.name.trim() || "Pessoa sem nome";
  if (card.kind === "note") return card.text.trim().slice(0, 40) || "Anotação vazia";
  const item = evidence.get(card.evidenceId);
  return item ? `${String(item.number)}. ${item.title}` : "";
}

export const labelOf = ({ label, kind }: Link): string =>
  label.trim() || (kind === "contradiction" ? "Não combina" : "Qual é a relação?");

export function describeLink(link: Link, { cards }: Board, evidence: EvidenceById): string {
  const nameOf = (id: string) => {
    const card = cards.find((one) => one.id === id);
    return card ? titleOf(card, evidence) : "";
  };
  return `${nameOf(link.from)} ${link.isDirected ? "→" : "↔"} ${nameOf(link.to)}`;
}
