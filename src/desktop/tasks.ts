import { extensionOf } from "../services/vfs/names.ts";

export type FileKind =
  | "image"
  | "audio"
  | "recording"
  | "pdf"
  | "table"
  | "text"
  | "locked"
  | "archive"
  | "other";

const extensions: Record<Exclude<FileKind, "other">, string[]> = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"],
  audio: ["wav", "mp3"],
  recording: ["cam"],
  pdf: ["pdf"],
  table: ["csv", "tsv"],
  text: ["txt", "md", "log"],
  locked: ["cofre"],
  archive: ["zip"],
};

/** By the name alone. If the bytes tell another story, finding that out is up to the player. */
export function kindOfName(name: string): FileKind {
  const extension = extensionOf(name).toLowerCase();
  const kinds = Object.entries(extensions) as [FileKind, string[]][];
  return kinds.find(([, known]) => known.includes(extension))?.[0] ?? "other";
}

type Task = { any: string } & Partial<Record<FileKind, string>>;

/** What each tool does for a file, by the kind of file. Never about one file in particular. */
const tasks: Partial<Record<string, Task>> = {
  viewer: {
    any: "Tentar ver o conteúdo",
    image: "Olhar de perto, com zoom e luz",
    audio: "Ouvir e ver o som",
    recording: "Ver quadro a quadro",
    pdf: "Ler as páginas",
    table: "Ver em linhas e colunas",
    text: "Ler o texto",
  },
  notepad: { any: "Ler como texto puro", text: "Ler e editar o texto" },
  metadata: {
    any: "Procurar dados escondidos",
    image: "Procurar data, lugar e aparelho",
    pdf: "Ver quem escreveu e quando",
  },
  compare: { any: "Comparar com outro arquivo" },
  vault: { any: "Tentar abrir com senha", locked: "Abrir com a senha" },
  hash: { any: "Conferir se é igual a outro" },
  hex: { any: "Descobrir o tipo verdadeiro" },
  decoder: { any: "Decifrar texto embaralhado" },
};

export function taskOf(appId: string, name: string): string {
  const task = tasks[appId];
  return task?.[kindOfName(name)] ?? task?.any ?? "Abrir";
}

const usual = ["viewer", "metadata", "compare", "hex", "hash", "notepad", "decoder", "vault"];
const orders: Partial<Record<FileKind, string[]>> = {
  text: ["viewer", "notepad", "decoder", "compare", "metadata", "hash", "hex", "vault"],
  locked: ["vault", "metadata", "hex", "hash", "compare", "viewer", "notepad", "decoder"],
  other: ["hex", "metadata", "viewer", "notepad", "vault", "decoder", "compare", "hash"],
};

/** Every tool, starting with the ones that usually help with that kind of file. */
export function orderByTask<T extends { id: string }>(tools: T[], name: string): T[] {
  const order = orders[kindOfName(name)] ?? usual;
  const placeOf = ({ id }: T) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...tools].sort((a, b) => placeOf(a) - placeOf(b));
}
