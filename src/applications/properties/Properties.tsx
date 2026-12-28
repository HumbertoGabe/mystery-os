import type { ApplicationProps } from "../../desktop/application.ts";
import { typeOf } from "../../desktop/entries.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { Message } from "../../shared/components/controls.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { formatDateTime, formatSize } from "../../shared/text.ts";

async function load(entryId: string) {
  const entry = await vfs.get(entryId);
  const above = await vfs.ancestors(entryId);
  const volumes = await vfs.volumes();
  if (!entry.ok || !above.ok || !volumes.ok) return null;
  const volume = volumes.value.find(({ id }) => id === entry.value.volumeId);
  const isInTree = [...above.value, entry.value][0]?.id === volume?.rootId;
  const folders = above.value.slice(1).map(({ name }) => name);
  return {
    entry: entry.value,
    place: isInTree ? [volume?.name ?? "", ...folders].join("/") : "Lixeira",
    isReadOnly: volume?.access === "read",
    timeZone: volume?.timeZone,
  };
}

export function Properties({ windowId }: ApplicationProps) {
  const entryId = useDesktop((state) => state.windows[windowId]?.params?.entryId) ?? "";
  const details = useLive(entryId, () => load(entryId));
  if (details === undefined) return null;
  if (details === null) return <Message>{errorMessages.fileMissing}</Message>;

  const { entry, place, isReadOnly, timeZone } = details;
  const { label, icon: Icon } = typeOf(entry);
  const rows: [string, string][] = [
    ["Tipo", label],
    ["Local", place],
    ...(entry.kind === "file"
      ? [
          [
            "Tamanho",
            `${formatSize(entry.size)} (${entry.size.toLocaleString("pt-BR")} bytes)`,
          ] satisfies [string, string],
        ]
      : []),
    ["Criado", formatDateTime(entry.createdAt, timeZone)],
    ["Modificado", formatDateTime(entry.modifiedAt, timeZone)],
    ...(entry.accessedAt
      ? [["Acessado", formatDateTime(entry.accessedAt, timeZone)] satisfies [string, string]]
      : []),
    ...(timeZone ? [["Fuso horário", timeZone] satisfies [string, string]] : []),
    ["Oculto", entry.isHidden ? "Sim" : "Não"],
    ["Acesso", isReadOnly ? "Somente leitura" : "Leitura e gravação"],
  ];
  return (
    <div className="p-5 text-sm select-text">
      <h3 className="flex items-center gap-3 font-medium wrap-anywhere">
        <Icon className="size-8 shrink-0 text-accent" />
        {entry.name}
      </h3>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        {rows.map(([term, description]) => (
          <div key={term} className="contents">
            <dt className="text-text-secondary">{term}</dt>
            <dd className="wrap-anywhere">{description}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
