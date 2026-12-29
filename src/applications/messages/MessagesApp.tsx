import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chat, ChatMessage } from "../../case-engine/communications.ts";
import { communications, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { foldText } from "../../services/vfs/names.ts";
import {
  Button,
  IconButton,
  inputStyle,
  Message,
  NewDot,
} from "../../shared/components/controls.tsx";
import { EvidenceIcon } from "../../shared/components/icons.tsx";
import { PhoneObject, SleepingCatObject } from "../../shared/components/objects.tsx";
import { deviceKinds, groupByKind } from "../../shared/device-kinds.ts";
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

type ChatViewProps = {
  /** The screen of a phone already says whose it is and who is on the other side. */
  isInPhone?: boolean;
  caseId: string;
  chat: Chat;
  messageId?: string | undefined;
  /** What can be done with the conversation as a whole. */
  actions?: ReactNode;
};

export function ChatView(props: ChatViewProps) {
  const { caseId, chat, messageId, actions, isInPhone = false } = props;
  const { title, participants, deviceName, deviceKind, timeZone, messages } = chat;
  const { icon: DeviceIcon } = deviceKinds[deviceKind];
  // Opening the conversation counts as reading it, so the mark is kept from before.
  const [firstNewId] = useState(() => messages.find(({ isNew }) => isNew)?.id);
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
    <section aria-label={`Conversa: ${title}`} className="flex min-h-0 min-w-0 flex-1 flex-col">
      {!isInPhone && (
        <header className="flex flex-wrap items-center gap-3 border-b border-border bg-elevated/60 px-4 py-3">
          <Avatar name={title} isOwner={false} />
          <div className="min-w-48 flex-1">
            <h3 className="font-serif text-lg leading-6 font-bold wrap-anywhere">{title}</h3>
            <p className="text-xs text-text-secondary wrap-anywhere">
              <span className="font-semibold text-accent">
                <DeviceIcon className="mr-1 inline size-3.5 align-[-0.15em]" />
                Extraída de: {deviceName}
              </span>{" "}
              · {participants.join(", ")} · {timeZone}
            </p>
          </div>
          {actions}
        </header>
      )}
      <ol className="arrive flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-4">
        {messages.map(({ id, sender, sentAt, text, attachments }, index) => {
          const { day, time } = split(sentAt, timeZone);
          const before = messages[index - 1];
          const isNewDay = !before || split(before.sentAt, timeZone).day !== day;
          // By convention, the first participant owns the device.
          const isOwner = sender === participants[0];
          return (
            <li key={id} ref={id === messageId ? found : undefined} className="flex flex-col">
              {id === firstNewId && index > 0 && (
                <p className="my-2 flex items-center gap-3 text-xs font-bold text-danger before:h-px before:flex-1 before:bg-current after:h-px after:flex-1 after:bg-current">
                  Novas mensagens
                </p>
              )}
              {isNewDay && (
                <p className="my-2 self-center rounded-full bg-background px-3.5 py-0.5 text-xs text-text-secondary">
                  {day}
                </p>
              )}
              <div
                className={`group flex max-w-[85%] items-end gap-2 ${isOwner ? "flex-row-reverse self-end" : "self-start"}`}
              >
                {!isInPhone && <Avatar name={sender} isOwner={isOwner} />}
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
  // The same conversation, as another device that the player already has keeps it.
  const others = chats.filter(
    ({ id, sharedId }) =>
      sharedId !== undefined && sharedId === selected?.sharedId && id !== selected.id,
  );
  const beside = others.find(({ id }) => id === params?.beside);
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

  if (selected && beside) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-border p-2">
          <Button
            onClick={() => {
              show({ chat: selected.id });
            }}
          >
            Voltar para a lista
          </Button>
          <p className="text-sm text-text-secondary">A mesma conversa, em dois dispositivos</p>
        </div>
        <div className="flex min-h-0 flex-1 divide-x-2 divide-frame">
          {[selected, beside].map((chat) => (
            <ChatView key={chat.id} caseId={caseId} chat={chat} messageId={messageId} />
          ))}
        </div>
      </div>
    );
  }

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
        <ul aria-label="Conversas" className="cascade min-h-0 flex-1 overflow-auto p-2">
          {results.length === 0 && (
            <li className="p-3 text-sm text-text-secondary">Nada encontrado.</li>
          )}
          {groupByKind(results, ({ chat }) => chat.deviceKind).map(
            ({ kind, group, icon: Icon, items }) => (
              <li key={kind} className="mb-3">
                <h3 className="mb-1 flex items-center gap-1.5 px-2 text-xs font-semibold text-text-secondary">
                  <Icon className="size-3.5" />
                  {group}
                </h3>
                <ul>
                  {items.map(({ chat, messages }) => {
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
                          <span className="flex items-center gap-2 font-semibold">
                            <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                            {chat.messages.some(({ isNew }) => isNew) && <NewDot />}
                          </span>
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
              </li>
            ),
          )}
        </ul>
      </div>
      {selected ? (
        <ChatView
          key={selected.id}
          caseId={caseId}
          chat={selected}
          messageId={messageId}
          actions={others.map((other) => (
            <span key={other.id} className="flex flex-wrap gap-2">
              <Button
                aria-label={`Ver no outro: ${other.deviceName}`}
                title={other.deviceName}
                onClick={() => {
                  show({ chat: other.id });
                }}
              >
                Ver no outro
              </Button>
              <Button
                onClick={() => {
                  show({ chat: selected.id, beside: other.id });
                }}
              >
                Lado a lado
              </Button>
            </span>
          ))}
        />
      ) : (
        <div className="flex-1">
          <Message art={PhoneObject}>Escolha uma conversa para ler.</Message>
        </div>
      )}
    </div>
  );
}
