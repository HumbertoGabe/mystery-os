import type { SourceTable } from "./source.ts";

type Call = {
  id: string;
  /** In UTC. */
  at: string;
  /** As the phone shows it: the name of a contact, or only the number. */
  who: string;
  type: "Recebida" | "Feita" | "Perdida" | "Recusada";
  /** Such as "3 min 12 s". Empty when nobody answered. */
  lasted?: string;
};
type Contact = { id: string; name: string; phone?: string; email?: string; note?: string };
type OnDevice = { id: string; deviceId: string };

/** The calls of a phone, which its viewer shows as a list and the player may save one by one. */
export function callLog(table: OnDevice, calls: Call[]): SourceTable {
  return {
    ...table,
    app: "calls",
    title: "Ligações",
    description: "Registro de chamadas do aparelho.",
    columns: [
      { label: "Quando", type: "time" },
      { label: "Contato", type: "text" },
      { label: "Tipo", type: "text" },
      { label: "Duração", type: "text" },
    ],
    rows: calls.map(({ id, at, who, type, lasted = "" }) => ({ id, cells: [at, who, type, lasted] })),
  };
}

export function contactList(table: OnDevice, contacts: Contact[]): SourceTable {
  return {
    ...table,
    app: "contacts",
    title: "Contatos",
    description: "Agenda do aparelho.",
    columns: ["Nome", "Telefone", "E-mail", "Observação"].map((label) => ({ label, type: "text" })),
    rows: contacts.map(({ id, name, phone = "", email = "", note = "" }) => ({
      id,
      cells: [name, phone, email, note],
    })),
  };
}
