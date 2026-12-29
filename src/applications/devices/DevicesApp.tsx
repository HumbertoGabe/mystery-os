import { useEffect, type ReactNode } from "react";
import type { CaseDevice } from "../../case-engine/cases.ts";
import type { Chat, Mailbox } from "../../case-engine/communications.ts";
import { cases, communications } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { openEntry, typeOf } from "../../desktop/entries.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { Button, NewDot, NewMark } from "../../shared/components/controls.tsx";
import { BackIcon } from "../../shared/components/icons.tsx";
import { deviceKinds, groupByKind } from "../../shared/device-kinds.ts";
import { formatDateTime } from "../../shared/text.ts";
import { foldersOf } from "../mail/threads.ts";
import { NoCase } from "../NoCase.tsx";
import { markDeviceSeen } from "./seen.ts";

type OwnedDevice = CaseDevice & { mailbox: Mailbox | undefined; chats: Chat[] };

async function load(): Promise<OwnedDevice[] | null> {
  const active = await cases.active();
  if (!active) return null;
  const mail = await communications.mail();
  const talks = await communications.chats();
  return active.devices.map((device) => ({
    ...device,
    mailbox: mail?.mailboxes.find(({ id }) => id === device.id),
    chats: (talks?.chats ?? []).filter(({ deviceId }) => deviceId === device.id),
  }));
}

async function loadFiles(rootIds: string[]) {
  const listed = await Promise.all(rootIds.map((rootId) => vfs.list(rootId)));
  return listed
    .flatMap((one) => (one.ok ? one.value : []))
    .filter(({ isHidden }) => !isHidden)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

const count = (number: number, one: string, many: string) =>
  number === 0 ? [] : [`${String(number)} ${number === 1 ? one : many}`];

/** Only the kinds of things that the device has. */
const contentsOf = ({ mailbox, chats }: OwnedDevice) =>
  [
    "Arquivos",
    ...count(mailbox?.messages.length ?? 0, "e-mail", "e-mails"),
    ...count(chats.length, "conversa", "conversas"),
  ].join(" · ");

function Shelf({ devices, onOpen }: { devices: OwnedDevice[]; onOpen: (id: string) => void }) {
  return (
    <div className="h-full overflow-auto p-5">
      {groupByKind(devices, ({ kind }) => kind).map(({ kind, group, object: Drawing, items }) => (
        <section key={kind} aria-label={group} className="mb-6">
          <h3 className="mb-3 font-serif text-lg font-bold">{group}</h3>
          <ul className="cascade grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3">
            {items.map((device) => (
              <li key={device.id}>
                <button
                  type="button"
                  onClick={() => {
                    onOpen(device.id);
                  }}
                  className="flex h-full w-full items-center gap-4 rounded-2xl border border-border bg-background p-4 text-left hover:bg-elevated"
                >
                  <Drawing className="size-14 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-anywhere">{device.name}</span>
                    <span className="block text-sm text-text-secondary">{contentsOf(device)}</span>
                  </span>
                  {device.isNew && <NewMark>Novo</NewMark>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Part({
  title,
  action,
  children,
}: {
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col rounded-2xl border border-border bg-background"
    >
      <h4 className="border-b border-border px-4 py-2.5 font-serif text-base font-bold">{title}</h4>
      <ul className="flex-1 p-2">{children}</ul>
      <div className="p-3 pt-0">{action}</div>
    </section>
  );
}

const rowStyle = "row flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-sm";

function DevicePage({ device, onBack }: { device: OwnedDevice; onBack: () => void }) {
  const { id, name, kind, timeZone, rootIds, mailbox, chats, isNew } = device;
  const { open, showIn } = useDesktop.getState();
  const files = useLive(`device-files:${rootIds.join(" ")}`, () => loadFiles(rootIds)) ?? [];
  const { label, object: Drawing } = deviceKinds[kind];

  useEffect(() => {
    const [rootId] = rootIds;
    if (isNew && rootId !== undefined) markDeviceSeen(rootId);
  }, [isNew, rootIds]);

  return (
    <div className="arrive flex h-full flex-col">
      <header className="flex items-center gap-4 border-b border-border bg-elevated/60 px-4 py-3">
        <Button onClick={onBack} className="flex items-center gap-1.5">
          <BackIcon />
          Dispositivos
        </Button>
        <Drawing className="size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-xl leading-7 font-bold wrap-anywhere">{name}</h3>
          <p className="text-xs text-text-secondary">
            {label} · fuso {timeZone}
          </p>
        </div>
      </header>
      <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3 overflow-auto p-4">
        <Part
          title="Arquivos"
          action={rootIds.map((rootId) => (
            <Button
              key={rootId}
              onClick={() => {
                open(applicationIds.explorer, { title: name, params: { directoryId: rootId } });
              }}
            >
              Ver no Explorador
            </Button>
          ))}
        >
          {files.map((entry) => {
            const { icon: Icon } = typeOf(entry);
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    openEntry(entry);
                  }}
                  className={rowStyle}
                >
                  <Icon className="size-6 shrink-0" />
                  <span className="min-w-0 truncate">{entry.name}</span>
                </button>
              </li>
            );
          })}
          {files.length === 0 && <li className="p-2 text-sm text-text-secondary">Nada à vista.</li>}
        </Part>
        {mailbox && (
          <Part
            title="E-mails"
            action={
              <Button
                onClick={() => {
                  showIn(applicationIds.mail, { mailbox: id });
                }}
              >
                Ver no E-mail
              </Button>
            }
          >
            {foldersOf(mailbox.messages).map((folder) => {
              const inside = mailbox.messages.filter((message) => message.folder === folder);
              return (
                <li key={folder}>
                  <button
                    type="button"
                    onClick={() => {
                      showIn(applicationIds.mail, { mailbox: id, folder });
                    }}
                    className={rowStyle}
                  >
                    <span className="min-w-0 flex-1 truncate">{folder}</span>
                    {inside.some((message) => message.isNew) && <NewDot />}
                    <span className="text-text-secondary">{inside.length}</span>
                  </button>
                </li>
              );
            })}
          </Part>
        )}
        {chats.length > 0 && (
          <Part
            title="Conversas"
            action={
              <Button
                onClick={() => {
                  showIn(applicationIds.messages, { chat: chats[0]?.id ?? "" });
                }}
              >
                Ver em Mensagens
              </Button>
            }
          >
            {chats.map(({ id: chatId, title, messages }) => {
              const last = messages.at(-1);
              return (
                <li key={chatId}>
                  <button
                    type="button"
                    onClick={() => {
                      showIn(applicationIds.messages, { chat: chatId });
                    }}
                    className={rowStyle}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{title}</span>
                      {last && (
                        <span className="block text-xs text-text-secondary">
                          {formatDateTime(last.sentAt, timeZone)}
                        </span>
                      )}
                    </span>
                    {messages.some((message) => message.isNew) && <NewDot />}
                  </button>
                </li>
              );
            })}
          </Part>
        )}
      </div>
    </div>
  );
}

/** Every device that the player received in the open case, and what is in each one. */
export function DevicesApp({ windowId }: ApplicationProps) {
  const deviceId = useDesktop((state) => state.windows[windowId]?.params?.device);
  const { setDetails } = useDesktop.getState();
  const devices = useLive("devices", load);
  if (devices === undefined) return null;
  if (devices === null) return <NoCase>Abra um caso para ver os dispositivos dele.</NoCase>;

  const show = (device: string) => {
    setDetails(windowId, { params: { device } });
  };
  const chosen = devices.find(({ id }) => id === deviceId);
  return chosen ? (
    <DevicePage
      key={chosen.id}
      device={chosen}
      onBack={() => {
        show("");
      }}
    />
  ) : (
    <Shelf devices={devices} onOpen={show} />
  );
}
