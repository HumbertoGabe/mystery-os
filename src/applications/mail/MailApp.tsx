import { useEffect, useState } from "react";
import type { Mail, Mailbox } from "../../case-engine/communications.ts";
import { INBOX } from "../../case-engine/schemas.ts";
import { communications, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { Attachments } from "../Attachments.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";
import { foldersOf, searchMail, threadsOf, type Thread } from "./threads.ts";

const nameOnly = (address: string) => address.replace(/\s*<[^>]*>$/, "") || address;
const subjectOf = ({ subject }: Mail) => subject || "(sem assunto)";

function MailMessage({ caseId, mail, timeZone }: { caseId: string; mail: Mail; timeZone: string }) {
  return (
    <article aria-label={subjectOf(mail)} className="border-b border-border p-4 last:border-0">
      <header className="flex items-start gap-3">
        <dl className="grid min-w-0 flex-1 grid-cols-[auto_1fr] gap-x-3 text-xs leading-5 select-text">
          <dt className="text-text-secondary">De</dt>
          <dd className="wrap-anywhere">{mail.from}</dd>
          <dt className="text-text-secondary">Para</dt>
          <dd className="wrap-anywhere">{mail.to.join(", ")}</dd>
          {mail.cc.length > 0 && (
            <>
              <dt className="text-text-secondary">Cc</dt>
              <dd className="wrap-anywhere">{mail.cc.join(", ")}</dd>
            </>
          )}
          <dt className="text-text-secondary">Data</dt>
          <dd>{formatDateTime(mail.sentAt, timeZone)}</dd>
        </dl>
        {mail.deviceId !== INBOX && (
          <Button onClick={() => void saveMessage(caseId, mail.id)}>Salvar como evidência</Button>
        )}
      </header>
      <p className="mt-4 max-w-[75ch] text-sm leading-6 wrap-anywhere whitespace-pre-wrap select-text">
        {mail.body}
      </p>
      <Attachments files={mail.attachments} />
    </article>
  );
}

function ThreadView(props: {
  caseId: string;
  mailbox: Mailbox;
  thread: Thread;
  onSelect: (thread: Thread) => void;
}) {
  const { caseId, mailbox, thread, onSelect } = props;
  const ids = thread.messages.map(({ id }) => id).join(" ");
  useEffect(() => {
    investigation.openedMessages(caseId, ids.split(" ")).catch(reportStorageFailure);
  }, [caseId, ids]);

  const elsewhere = threadsOf(mailbox.messages).filter(
    ({ id, folder }) => id === thread.id && folder !== thread.folder,
  );
  return (
    <section aria-label="Conversa" className="min-w-0 flex-1 overflow-auto">
      <header className="border-b border-border px-4 py-3">
        <h3 className="text-base font-semibold wrap-anywhere select-text">
          {subjectOf(thread.messages[0])}
        </h3>
        {elsewhere.length > 0 && (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            Esta conversa continua em
            {elsewhere.map((other) => (
              <button
                key={other.folder}
                type="button"
                onClick={() => {
                  onSelect(other);
                }}
                className="text-accent hover:underline"
              >
                {other.folder} ({other.messages.length})
              </button>
            ))}
          </p>
        )}
      </header>
      {thread.messages.map((mail) => (
        <MailMessage key={mail.id} caseId={caseId} mail={mail} timeZone={mailbox.timeZone} />
      ))}
    </section>
  );
}

const rowStyle =
  "w-full rounded px-3 py-2 text-left text-sm hover:bg-elevated aria-[current=true]:bg-elevated";

export function MailApp({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const [query, setQuery] = useState("");
  const data = useLive("mail", () => communications.mail());

  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para ler e-mails.</NoCase>;

  const { caseId, mailboxes } = data;
  // The investigator's mailbox may be empty. Then the first device is a better start.
  const mailbox =
    mailboxes.find(({ id }) => id === params?.mailbox) ??
    mailboxes.find(({ messages }) => messages.length > 0) ??
    mailboxes[0];
  if (!mailbox) return null;
  const folders = foldersOf(mailbox.messages);
  const folder = folders.find((name) => name === params?.folder) ?? folders[0];
  const isSearching = query.trim() !== "";
  const threads = threadsOf(
    isSearching
      ? searchMail(mailbox.messages, query)
      : mailbox.messages.filter((mail) => mail.folder === folder),
  );
  // Complete even when the search found a single message of it.
  const selected = threadsOf(mailbox.messages).find(
    (thread) => thread.id === params?.thread && thread.folder === params.folder,
  );

  const show = (next: Record<string, string>) => {
    useDesktop.getState().setDetails(windowId, { params: next });
  };
  const select = (thread: Thread) => {
    show({ mailbox: mailbox.id, folder: thread.folder, thread: thread.id });
  };

  return (
    <div className="flex h-full">
      <nav aria-label="Caixas de e-mail" className="w-48 shrink-0 overflow-auto border-r border-border p-2">
        {mailboxes.map(({ id, name, messages }) => {
          const newCount = id === INBOX ? messages.filter(({ isNew }) => isNew).length : 0;
          return (
            <div key={id} className="mb-3">
              <button
                type="button"
                aria-current={id === mailbox.id}
                onClick={() => {
                  setQuery("");
                  show({ mailbox: id });
                }}
                className={`${rowStyle} flex items-center gap-2 font-medium`}
              >
                <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
                {newCount > 0 && (
                  <span
                    aria-label={newCount === 1 ? "1 nova" : `${String(newCount)} novas`}
                    className="rounded-full bg-accent px-1.5 text-xs text-background"
                  >
                    {newCount}
                  </span>
                )}
              </button>
              {id === mailbox.id && id !== INBOX && (
                <ul className="mt-1 ml-3">
                  {folders.map((name) => (
                    <li key={name}>
                      <button
                        type="button"
                        aria-current={!isSearching && name === folder}
                        onClick={() => {
                          setQuery("");
                          show({ mailbox: id, folder: name });
                        }}
                        className={`${rowStyle} py-1.5 text-text-secondary aria-[current=true]:text-text-primary`}
                      >
                        {name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <div className="flex w-64 shrink-0 flex-col border-r border-border">
        <div className="border-b border-border p-2">
          <input
            type="search"
            aria-label="Pesquisar e-mails"
            placeholder="Pesquisar nesta caixa"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            className={`${inputStyle} w-full`}
          />
        </div>
        <ul aria-label="E-mails" className="min-h-0 flex-1 overflow-auto p-2">
          {threads.length === 0 && (
            <li className="p-3 text-sm text-text-secondary">
              {isSearching ? "Nada encontrado." : "Nenhum e-mail aqui."}
            </li>
          )}
          {threads.map((thread) => {
            const { latest, messages } = thread;
            const isBold =
              mailbox.id === INBOX
                ? messages.some(({ isNew }) => isNew)
                : messages.some(({ isRead }) => !isRead);
            return (
              <li key={`${thread.folder}/${thread.id}`}>
                <button
                  type="button"
                  aria-current={thread.id === selected?.id && thread.folder === selected.folder}
                  onClick={() => {
                    select(thread);
                  }}
                  className={rowStyle}
                >
                  <span className={`flex gap-2 ${isBold ? "font-semibold" : ""}`}>
                    <span className="min-w-0 flex-1 truncate">{nameOnly(latest.from)}</span>
                    {messages.length > 1 && (
                      <span className="text-text-secondary">{messages.length}</span>
                    )}
                  </span>
                  <span className={`block truncate ${isBold ? "font-semibold" : ""}`}>
                    {subjectOf(latest)}
                    {isBold && <span className="sr-only"> (não lido)</span>}
                  </span>
                  <span className="block truncate text-xs text-text-secondary">
                    {formatDateTime(latest.sentAt, mailbox.timeZone)}
                    {isSearching && ` · ${thread.folder}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {selected ? (
        <ThreadView
          key={`${mailbox.id}/${selected.folder}/${selected.id}`}
          caseId={caseId}
          mailbox={mailbox}
          thread={selected}
          onSelect={select}
        />
      ) : (
        <div className="flex-1">
          <Message>Escolha um e-mail para ler.</Message>
        </div>
      )}
    </div>
  );
}
