import { useEffect, useState } from "react";
import type { Page } from "../../case-engine/schemas.ts";
import { cases, investigation, web } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { BackIcon, ForwardIcon } from "../../shared/components/icons.tsx";
import { GlobeObject } from "../../shared/components/objects.tsx";
import { MarkdownView } from "../../shared/markdown/MarkdownView.tsx";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";

/** One of the two. Neither is the start page. */
type Place = { address?: string; query?: string };

type LinkProps = { title: string; address: string; excerpt?: string; onOpen: () => void };

function PageLink({ title, address, excerpt, onOpen }: LinkProps) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="row w-full px-3 py-2 text-left">
        <span className="block font-semibold wrap-anywhere">{title}</span>
        <span className="block truncate text-xs text-accent">{address}</span>
        {excerpt !== undefined && (
          <span className="mt-0.5 block text-sm leading-6 text-text-secondary wrap-anywhere">
            {excerpt}
          </span>
        )}
      </button>
    </li>
  );
}

function PageView(props: { caseId: string; page: Page; onOpen: (address: string) => void }) {
  const { caseId, page, onOpen } = props;
  const { id, title, body, image } = page;
  const number = useCollected().ofItem(id);
  useEffect(() => {
    investigation.openedMessages(caseId, [id]).catch(reportStorageFailure);
  }, [caseId, id]);
  return (
    <section aria-label={title} className="paper arrive min-h-full">
      <header className="flex flex-wrap items-start gap-3 border-b border-border px-6 py-4">
        <h3 className="min-w-48 flex-1 font-serif text-2xl font-bold wrap-anywhere">{title}</h3>
        <EvidenceChip number={number} />
        <Button onClick={() => void saveMessage(caseId, id)}>Salvar como evidência</Button>
      </header>
      {image && (
        <img
          src={image.data}
          alt={image.alt}
          className="mx-auto mt-6 max-h-96 max-w-[min(70ch,100%)] px-6 object-contain"
        />
      )}
      <MarkdownView text={body} onFollow={onOpen} />
    </section>
  );
}

function Results(props: { caseId: string; query: string; onOpen: (address: string) => void }) {
  const { caseId, query, onOpen } = props;
  const found = useLive(`web:${caseId}:${query}`, () => web.search(caseId, query));
  if (!found) return null;
  const { results, isPartial } = found;
  return (
    <section aria-label="Resultados" className="mx-auto max-w-[76ch] p-4">
      <p role="status" className="px-3 pb-2 text-sm text-text-secondary">
        {results.length === 0
          ? "Nada encontrado. Tente menos palavras, ou outro jeito de dizer. Palavras com menos de três letras não contam."
          : isPartial
            ? `Os ${String(results.length)} mais próximos. Há outros: use palavras mais específicas.`
            : results.length === 1
              ? "1 resultado"
              : `${String(results.length)} resultados`}
      </p>
      <ul className="cascade">
        {results.map(({ id, title, address, excerpt }) => (
          <PageLink
            key={id}
            title={title}
            address={address}
            excerpt={excerpt}
            onOpen={() => {
              onOpen(address);
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function Start({ caseId, onOpen }: { caseId: string; onOpen: (address: string) => void }) {
  const visited = useLive(`visited:${caseId}`, () => web.visited(caseId));
  if (!visited) return null;
  if (visited.length === 0) {
    return (
      <Message art={GlobeObject}>
        <p className="max-w-[46ch]">
          Escreva um nome, um lugar ou um endereço. Esta é uma cópia da internet, guardada só para
          este caso.
        </p>
      </Message>
    );
  }
  return (
    <section aria-label="Páginas visitadas" className="mx-auto max-w-[76ch] p-4">
      <h3 className="px-3 pb-1 font-serif text-lg font-bold">Páginas que você já abriu</h3>
      <ul className="cascade">
        {visited.map(({ id, title, address }) => (
          <PageLink
            key={id}
            title={title}
            address={address}
            onOpen={() => {
              onOpen(address);
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function Content({ caseId, place, onOpen }: { caseId: string; place: Place; onOpen: (address: string) => void }) {
  const { address, query } = place;
  const page = useLive(`page:${caseId}:${address ?? ""}`, async () =>
    address === undefined ? null : web.page(caseId, address),
  );
  if (query !== undefined) return <Results caseId={caseId} query={query} onOpen={onOpen} />;
  if (address === undefined) return <Start caseId={caseId} onOpen={onOpen} />;
  if (page === undefined) return null;
  if (page) return <PageView key={page.id} caseId={caseId} page={page} onOpen={onOpen} />;
  return (
    <Message>
      <p className="font-serif text-xl font-bold text-text-primary">Página não encontrada</p>
      <p className="max-w-[46ch] wrap-anywhere">
        Não há cópia de {address}. Confira se o endereço está escrito como você o encontrou.
      </p>
    </Message>
  );
}

/** Something with a dot and no spaces, such as "site.example/page". */
const looksLikeAddress = (text: string) => /^\S+\.\S+$/.test(text);

export function BrowserApp({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const active = useLive("browser", () => cases.active());
  const place: Place = params ?? {};
  const shown = place.address ?? place.query ?? "";
  const [typed, setTyped] = useState<{ on: string; text: string } | null>(null);
  const [back, setBack] = useState<Place[]>([]);
  const [forward, setForward] = useState<Place[]>([]);
  if (active === undefined) return null;
  if (active === null) return <NoCase>Abra um caso para navegar.</NoCase>;

  // What was being typed belongs to the page where it was typed.
  const text = typed?.on === shown ? typed.text : shown;
  const show = (next: Place) => {
    setTyped(null);
    useDesktop.getState().setDetails(windowId, { params: { ...next } });
  };
  const go = (next: Place) => {
    setBack([...back, place]);
    setForward([]);
    show(next);
  };
  const open = (address: string) => {
    go({ address });
  };
  const previous = back.at(-1);
  const next = forward.at(-1);
  return (
    <div className="flex h-full flex-col">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const wanted = text.trim();
          if (wanted === "") go({});
          else go(looksLikeAddress(wanted) ? { address: wanted } : { query: wanted });
        }}
        className="flex items-center gap-2 border-b border-border p-2"
      >
        <IconButton
          label="Voltar"
          disabled={!previous}
          onClick={() => {
            if (!previous) return;
            setBack(back.slice(0, -1));
            setForward([...forward, place]);
            show(previous);
          }}
        >
          <BackIcon />
        </IconButton>
        <IconButton
          label="Avançar"
          disabled={!next}
          onClick={() => {
            if (!next) return;
            setForward(forward.slice(0, -1));
            setBack([...back, place]);
            show(next);
          }}
        >
          <ForwardIcon />
        </IconButton>
        <input
          aria-label="Endereço ou busca"
          placeholder="Busque ou digite um endereço"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={({ target }) => {
            setTyped({ on: shown, text: target.value });
          }}
          onFocus={({ target }) => {
            target.select();
          }}
          className={`${inputStyle} min-w-0 flex-1`}
        />
        <Button type="submit" tone="primary">
          Ir
        </Button>
        <Button
          onClick={() => {
            go({});
          }}
        >
          Visitadas
        </Button>
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        <Content caseId={active.id} place={place} onOpen={open} />
      </div>
    </div>
  );
}
