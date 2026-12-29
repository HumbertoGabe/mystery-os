import { useState, type ReactNode } from "react";
import { search } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry, typeOf } from "../../desktop/entries.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import {
  CardIndexObject,
  LetterObject,
  PhoneObject,
  SleepingCatObject,
} from "../../shared/components/objects.tsx";
import { formatDateTime } from "../../shared/text.ts";

function Result(props: {
  icon: ReactNode;
  title: string;
  place: string;
  excerpt?: string;
  onOpen: () => void;
}) {
  const { icon, title, place, excerpt, onOpen } = props;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="row flex w-full items-start gap-3 px-3 py-2 text-left text-sm"
      >
        <span className="mt-0.5 shrink-0">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          {excerpt !== undefined && excerpt !== title && (
            <span className="block wrap-anywhere">{excerpt}</span>
          )}
          <span className="block truncate text-xs text-text-secondary">{place}</span>
        </span>
      </button>
    </li>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <section aria-label={title} className="p-2">
      <h3 className="px-3 py-1 font-serif text-base font-bold">
        {title} ({count})
      </h3>
      <ul className="cascade">{children}</ul>
    </section>
  );
}

function Results({ text }: { text: string }) {
  const results = useLive(`search:${text}`, () => search.find(text));
  const { showIn } = useDesktop.getState();
  if (!results) return null;
  const { files, mails, chats, isPartial } = results;
  if (files.length + mails.length + chats.length === 0) {
    return <Message art={SleepingCatObject}>Nada encontrado para “{text}”.</Message>;
  }
  return (
    <>
      <Group title="Arquivos" count={files.length}>
        {files.map(({ entry, path, excerpt }) => {
          const { icon: Icon } = typeOf(entry);
          return (
            <Result
              key={entry.id}
              icon={<Icon className="size-8" />}
              title={entry.name}
              place={path}
              {...(excerpt !== undefined && { excerpt })}
              onOpen={() => {
                openEntry(entry);
              }}
            />
          );
        })}
      </Group>
      <Group title="E-mails" count={mails.length}>
        {mails.map(({ mailbox, mail, excerpt }) => (
          <Result
            key={mail.id}
            icon={<LetterObject className="size-8" />}
            title={mail.subject || "(sem assunto)"}
            excerpt={excerpt}
            place={`${mailbox.name}, ${mail.folder} · ${formatDateTime(mail.sentAt, mailbox.timeZone)}`}
            onOpen={() => {
              showIn("mail", { mailbox: mailbox.id, folder: mail.folder, thread: mail.threadId });
            }}
          />
        ))}
      </Group>
      <Group title="Mensagens" count={chats.length}>
        {chats.map(({ chat, message, excerpt }) => (
          <Result
            key={message.id}
            icon={<PhoneObject className="size-8" />}
            title={`${message.sender}, em ${chat.title}`}
            excerpt={excerpt}
            place={`${chat.deviceName} · ${formatDateTime(message.sentAt, chat.timeZone)}`}
            onOpen={() => {
              showIn("messages", { chat: chat.id, message: message.id });
            }}
          />
        ))}
      </Group>
      {isPartial && (
        <p className="px-5 pb-4 text-xs text-text-secondary">
          Há mais resultados. Use um texto mais específico.
        </p>
      )}
    </>
  );
}

export function SearchApp({ windowId }: ApplicationProps) {
  const text = useDesktop((state) => state.windows[windowId]?.params?.text) ?? "";
  const [typed, setTyped] = useState(text);
  return (
    <div className="flex h-full flex-col">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          useDesktop.getState().setDetails(windowId, { params: { text: typed.trim() } });
        }}
        className="flex gap-2 border-b border-border p-3"
      >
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
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        {text === "" ? (
          <Message art={CardIndexObject}>
            <p className="max-w-sm">
              Procura em arquivos de texto, nomes, e-mails, conversas e nas suas notas. O que está
              oculto, protegido ou compactado fica de fora.
            </p>
          </Message>
        ) : (
          <Results text={text} />
        )}
      </div>
    </div>
  );
}
