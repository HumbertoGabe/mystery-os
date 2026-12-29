import { useEffect, useRef, useState } from "react";
import type { Chat, ChatMessage } from "../../case-engine/communications.ts";
import { communications, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { foldText } from "../../services/vfs/names.ts";
import { IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { EvidenceIcon } from "../../shared/components/icons.tsx";
import { PhoneObject, SleepingCatObject } from "../../shared/components/objects.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { Attachments } from "../Attachments.tsx";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";

/** "01/03/2026, 10:00", in the time zone of the device. */
function split(sentAt: string, timeZone: string) {
  const [day = "", time = ""] = formatDateTime(sentAt, timeZone).split(", ");
  return { day, time };
}

function matches({ sender, text, attachments }: ChatMessage, wanted: string): boolean {
  return foldText([sender, text, ...attachments.map(({ name }) => name)].join("\n")).includes(
    wanted,
  );
}

function Avatar({ name, isOwner }: { name: string; isOwner: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-content-center rounded-full font-bold text-[#2b2318] ${isOwner ? "bg-[#e3b878]" : "bg-[#a9cfc2]"}`}
    >
      {Array.from(name)[0]?.toUpperCase()}
    </span>
  );
}

function ChatView({ caseId, chat, messageId }: { caseId: string; chat: Chat; messageId?: string }) {
  const { title, participants, deviceName, timeZone, messages } = chat;
  const collected = useCollected();
  const found = useRef<HTMLLIElement>(null);
  const ids = messages.map(({ id }) => id).join(" ");

  useEffect(() => {
    investigation.openedMessages(caseId, ids.split(" ")).catch(reportStorageFailure);
  }, [caseId, ids]);
  useEffect(() => {
    if (messageId !== undefined) found.current?.scrollIntoView({ block: "center" });
  }, [messageId]);

  return (
    <section aria-label={`Conversa: ${title}`} className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-border bg-elevated/60 px-4 py-3">
        <Avatar name={title} isOwner={false} />
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-lg leading-6 font-bold wrap-anywhere">{title}</h3>
          <p className="text-xs text-text-secondary wrap-anywhere">
            <span className="font-semibold text-accent">Extraída de: {deviceName}</span> ·{" "}
            {participants.join(", ")} · {timeZone}
          </p>
        </div>
      </header>
      <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-4">
        {messages.map(({ id, sender, sentAt, text, attachments }, index) => {
          const { day, time } = split(sentAt, timeZone);
          const before = messages[index - 1];
          const isNewDay = !before || split(before.sentAt, timeZone).day !== day;
          // By convention, the first participant owns the device.
          const isOwner = sender === participants[0];
          return (
            <li key={id} ref={id === messageId ? found : undefined} className="flex flex-col">
              {isNewDay && (
                <p className="my-2 self-center rounded-full bg-background px-3.5 py-0.5 text-xs text-text-secondary">
                  {day}
                </p>
              )}
              <div
                className={`group flex max-w-[85%] items-end gap-2 ${isOwner ? "flex-row-reverse self-end" : "self-start"}`}
              >
                <Avatar name={sender} isOwner={isOwner} />
                <div
                  className={`bubble min-w-0 rounded-2xl px-3.5 py-2 text-sm ${isOwner ? "bg-[#6b563d]" : "bg-[#41665f]"} ${id === messageId ? "ring-3 ring-accent" : ""}`}
                >
                  <p className="text-xs font-bold">{sender}</p>
                  {text !== "" && (
                    <p className="leading-6 wrap-anywhere whitespace-pre-wrap select-text">
                      {text}
                    </p>
                  )}
                  <Attachments files={attachments} />
                  <p className="mt-1 text-right text-xs text-text-secondary">{time}</p>
                </div>
                <EvidenceChip number={collected.ofItem(id)} />
                <IconButton
                  label="Salvar como evidência"
                  onClick={() => void saveMessage(caseId, id)}
                  className="opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <EvidenceIcon />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const rowStyle = "row w-full px-3 py-2 text-left text-sm";

export function MessagesApp({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const [query, setQuery] = useState("");
  const data = useLive("chats", () => communications.chats());

  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para ler conversas.</NoCase>;
  const { caseId, chats } = data;
  if (chats.length === 0) {
    return (
      <Message art={SleepingCatObject}>
        Nenhum dispositivo deste caso tem conversas até agora.
      </Message>
    );
  }

  const selected = chats.find(({ id }) => id === params?.chat);
  const messageId = params?.message;
  const wanted = foldText(query.trim());
  const show = (next: Record<string, string>) => {
    useDesktop.getState().setDetails(windowId, { params: next });
  };
  const results = chats.flatMap((chat) => {
    const isPerson = foldText([chat.title, ...chat.participants].join("\n")).includes(wanted);
    const messages = chat.messages.filter((message) => matches(message, wanted));
    return wanted === "" || isPerson || messages.length > 0 ? [{ chat, messages }] : [];
  });

  return (
    <div className="flex h-full">
      <div className="flex w-64 shrink-0 flex-col border-r border-border">
        <div className="border-b border-border p-2">
          <input
            type="search"
            aria-label="Pesquisar conversas"
            placeholder="Pesquisar"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            className={`${inputStyle} w-full`}
          />
        </div>
        <ul aria-label="Conversas" className="min-h-0 flex-1 overflow-auto p-2">
          {results.length === 0 && (
            <li className="p-3 text-sm text-text-secondary">Nada encontrado.</li>
          )}
          {results.map(({ chat, messages }) => {
            const last = chat.messages.at(-1);
            return (
              <li key={chat.id}>
                <button
                  type="button"
                  aria-current={chat.id === selected?.id}
                  onClick={() => {
                    show({ chat: chat.id });
                  }}
                  className={rowStyle}
                >
                  <span className="block truncate font-semibold">{chat.title}</span>
                  <span className="block truncate text-xs text-text-secondary">
                    {chat.deviceName}
                    {last && ` · ${formatDateTime(last.sentAt, chat.timeZone)}`}
                  </span>
                </button>
                {wanted !== "" && (
                  <ul className="ml-3">
                    {messages.map(({ id, sender, text }) => (
                      <li key={id}>
                        <button
                          type="button"
                          aria-current={id === messageId}
                          onClick={() => {
                            show({ chat: chat.id, message: id });
                          }}
                          className={`${rowStyle} truncate py-1.5 text-xs text-text-secondary`}
                        >
                          {sender}: {text || "anexo"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {selected ? (
        <ChatView
          key={selected.id}
          caseId={caseId}
          chat={selected}
          {...(messageId !== undefined && { messageId })}
        />
      ) : (
        <div className="flex-1">
          <Message art={PhoneObject}>Escolha uma conversa para ler.</Message>
        </div>
      )}
    </div>
  );
}
