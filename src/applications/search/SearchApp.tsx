import { useState } from "react";
import { search } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry, typeOf } from "../../desktop/entries.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { Match, SearchFilters, SearchOrder } from "../../services/search/search.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import {
  CardIndexObject,
  LetterObject,
  PhoneObject,
  SleepingCatObject,
} from "../../shared/components/objects.tsx";
import { formatDateTime } from "../../shared/text.ts";

const kinds = { file: "Arquivos", note: "Anotações", mail: "E-mails", message: "Mensagens" };
const orders: Record<SearchOrder, string> = {
  newest: "Mais recentes primeiro",
  oldest: "Mais antigos primeiro",
  name: "Nome",
};

function open(match: Match): void {
  const { showIn } = useDesktop.getState();
  if (match.kind === "mail") {
    const { mail, placeId } = match;
    showIn("mail", { mailbox: placeId, folder: mail.folder, thread: mail.threadId });
  } else if (match.kind === "message") {
    showIn("messages", { chat: match.chatId, message: match.message.id });
  } else {
    openEntry(match.entry);
  }
}

function describePlace(match: Match): string {
  const date = formatDateTime(match.time, match.timeZone);
  if (match.kind === "mail") return `${match.placeName}, ${match.mail.folder} · ${date}`;
  return `${"path" in match ? match.path : match.placeName} · ${date}`;
}

function Result({ match }: { match: Match }) {
  const { name, excerpt } = match;
  const Icon =
    match.kind === "mail"
      ? LetterObject
      : match.kind === "message"
        ? PhoneObject
        : typeOf(match.entry).icon;
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          open(match);
        }}
        className="row flex w-full items-start gap-3 px-3 py-2 text-left text-sm"
      >
        <Icon className="mt-0.5 size-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{name}</span>
          {excerpt !== undefined && excerpt !== name && (
            <span className="block wrap-anywhere">{excerpt}</span>
          )}
          <span className="block truncate text-xs text-text-secondary">{describePlace(match)}</span>
        </span>
      </button>
    </li>
  );
}

type ResultsProps = { text: string; filters: SearchFilters; order: SearchOrder };

function Results({ text, filters, order }: ResultsProps) {
  const key = `search:${order}:${JSON.stringify(filters)}:${text}`;
  const results = useLive(key, () => search.find(text, filters, order));
  if (!results) return null;
  const { matches, total } = results;
  if (total === 0) {
    return (
      <Message art={SleepingCatObject}>
        <p>Nada encontrado para “{text}”.</p>
        {Object.keys(filters).length > 0 && <p className="mt-1">Há filtros ligados.</p>}
      </Message>
    );
  }
  return (
    <section aria-label="Resultados" className="p-2">
      <p role="status" className="px-3 py-1 text-xs text-text-secondary">
        {total === 1 ? "1 resultado" : `${String(total)} resultados`}
        {total > matches.length && `. Estes são os primeiros ${String(matches.length)}`}
      </p>
      <ul>
        {matches.map((match) => (
          <Result key={`${match.kind}:${idOf(match)}`} match={match} />
        ))}
      </ul>
    </section>
  );
}

function idOf(match: Match): string {
  if (match.kind === "mail") return match.mail.id;
  return match.kind === "message" ? match.message.id : match.entry.id;
}

const fieldStyle = `${inputStyle} max-w-44 py-1 text-xs`;

type PickProps = {
  label: string;
  any: string;
  value: string | undefined;
  options: { id: string; name: string }[];
  onPick: (value: string | undefined) => void;
};

function Pick({ label, any, value = "", options, onPick }: PickProps) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={({ target }) => {
        onPick(target.value || undefined);
      }}
      className={fieldStyle}
    >
      <option value="">{any}</option>
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}

const kindOptions = Object.entries(kinds).map(([id, name]) => ({ id, name }));

export function SearchApp({ windowId }: ApplicationProps) {
  const text = useDesktop((state) => state.windows[windowId]?.params?.text) ?? "";
  const [typed, setTyped] = useState(text);
  const [shownText, setShownText] = useState(text);
  // The start menu may ask for something else while the window is open.
  if (shownText !== text) {
    setShownText(text);
    setTyped(text);
  }
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const [order, setOrder] = useState<SearchOrder>("newest");
  const choices = useLive("search-choices", () => search.choices());
  const filters = Object.fromEntries(
    Object.entries(chosen).filter(([, value]) => value !== undefined),
  ) as SearchFilters;
  const pick = (key: keyof SearchFilters) => (value: string | undefined) => {
    setChosen((current) => ({ ...current, [key]: value }));
  };
  return (
    <div className="flex h-full flex-col">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          useDesktop.getState().setDetails(windowId, { params: { text: typed.trim() } });
        }}
        className="border-b border-border p-3"
      >
        <div className="flex gap-2">
          <input
            type="search"
            aria-label="O que procurar"
            placeholder="Um nome, uma placa, um número…"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            className={`${inputStyle} min-w-0 flex-1`}
          />
          <Button type="submit" tone="primary" disabled={typed.trim() === ""}>
            Buscar
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          <Pick
            label="Onde"
            any="Todo lugar"
            value={chosen.placeId}
            options={choices?.places ?? []}
            onPick={pick("placeId")}
          />
          <Pick
            label="Tipo"
            any="Todo tipo"
            value={chosen.kind}
            options={kindOptions}
            onPick={pick("kind")}
          />
          <Pick
            label="Pessoa"
            any="Qualquer pessoa"
            value={chosen.person}
            options={(choices?.people ?? []).map((name) => ({ id: name, name }))}
            onPick={pick("person")}
          />
          {(["from", "to"] as const).map((key) => (
            <label key={key} className="flex items-center gap-1.5">
              {key === "from" ? "De" : "Até"}
              <input
                type="date"
                value={chosen[key] ?? ""}
                onChange={({ target }) => {
                  pick(key)(target.value || undefined);
                }}
                className={fieldStyle}
              />
            </label>
          ))}
          {Object.keys(filters).length > 0 && (
            <Button
              type="button"
              onClick={() => {
                setChosen({});
              }}
            >
              Limpar filtros
            </Button>
          )}
          <label className="ml-auto flex items-center gap-1.5">
            Ordem
            <select
              value={order}
              onChange={({ target }) => {
                setOrder(target.value as SearchOrder);
              }}
              className={fieldStyle}
            >
              {Object.entries(orders).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        {text === "" ? (
          <Message art={CardIndexObject}>
            <p className="max-w-sm">
              Procura em arquivos, e-mails, conversas e nas suas anotações. Uma boa pergunta cabe em
              uma ou duas palavras.
            </p>
          </Message>
        ) : (
          <Results text={text} filters={filters} order={order} />
        )}
      </div>
    </div>
  );
}
