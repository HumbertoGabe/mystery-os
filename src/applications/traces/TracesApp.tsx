import { useEffect, useState } from "react";
import { showCell } from "../../case-engine/places.ts";
import type { TraceTable } from "../../case-engine/tables.ts";
import { cases, investigation, tables } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { foldText } from "../../services/vfs/names.ts";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { EvidenceIcon } from "../../shared/components/icons.tsx";
import { TracesObject } from "../../shared/components/objects.tsx";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";
import { compareCells } from "../viewer/csv.ts";

const PAGE = 200;

async function load() {
  const active = await cases.active();
  if (!active) return null;
  return {
    caseId: active.id,
    hasWeb: active.features.includes("web"),
    list: await tables.traces(active.id),
  };
}

type TraceProps = { caseId: string; table: TraceTable; hasWeb: boolean };

function Trace({ caseId, table, hasWeb }: TraceProps) {
  const { id: tableId, title, description, deviceName, timeZone, columns, rows } = table;
  const [sort, setSort] = useState({ column: 0, isDescending: false, isOn: false });
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const collected = useCollected();
  useEffect(() => {
    const ids = rows.map(({ id }) => id);
    investigation.openedMessages(caseId, ids).catch(reportStorageFailure);
    // The rows of a table never change while its case is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, tableId]);

  const wanted = foldText(query.trim());
  const found = rows.filter(({ cells }) =>
    foldText(cells.map((cell, index) => showCell(columns[index], cell, timeZone)).join("\n")).includes(wanted),
  );
  if (sort.isOn) {
    const { column, isDescending } = sort;
    const direction = isDescending ? -1 : 1;
    const isTime = columns[column]?.type === "time";
    found.sort((a, b) => {
      const [one, other] = [a.cells[column] ?? "", b.cells[column] ?? ""];
      // ISO times already sort as text.
      return (isTime ? one.localeCompare(other) : compareCells(one, other)) * direction;
    });
  }
  return (
    <section aria-label={title} className="flex min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-3">
        <div className="min-w-56 flex-1">
          <h3 className="font-serif text-lg font-bold wrap-anywhere">{title}</h3>
          <p className="text-xs text-text-secondary">
            {deviceName}. {description} Horários em {timeZone}.
          </p>
        </div>
        <input
          type="search"
          aria-label="Filtrar linhas"
          placeholder="Filtrar"
          value={query}
          onChange={({ target }) => {
            setQuery(target.value);
            setLimit(PAGE);
          }}
          className={`${inputStyle} w-48`}
        />
      </header>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div className="paper w-max min-w-full rounded-sm">
          <table className="w-full text-left text-sm tabular-nums select-text">
            <thead className="sticky -top-4 bg-[#7fa58f]">
              <tr>
                {columns.map(({ label }, column) => {
                  const isSorted = sort.isOn && sort.column === column;
                  return (
                    <th
                      key={column}
                      aria-sort={isSorted ? (sort.isDescending ? "descending" : "ascending") : "none"}
                      className="p-0 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSort({ column, isDescending: isSorted && !sort.isDescending, isOn: true });
                        }}
                        className="w-full px-3 py-2 text-left whitespace-nowrap hover:bg-black/10"
                      >
                        {label}
                        {isSorted && (
                          <span aria-hidden="true">{sort.isDescending ? " ↓" : " ↑"}</span>
                        )}
                      </button>
                    </th>
                  );
                })}
                <th className="px-3">
                  <span className="sr-only">Evidência</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, limit).map(({ id, cells }) => (
                <tr key={id} className="border-t border-border hover:bg-elevated/60">
                  {cells.map((cell, index) => {
                    const column = columns[index];
                    const isLink = hasWeb && column?.type === "address" && cell !== "";
                    return (
                      <td key={index} className="max-w-md px-3 py-1.5 wrap-anywhere">
                        {isLink ? (
                          <button
                            type="button"
                            role="link"
                            title="Abrir no navegador"
                            onClick={() => {
                              useDesktop
                                .getState()
                                .showIn(applicationIds.browser, { address: cell });
                            }}
                            className="text-left font-semibold text-[#1f5f9e] underline"
                          >
                            {cell}
                          </button>
                        ) : (
                          showCell(column, cell, timeZone)
                        )}
                      </td>
                    );
                  })}
                  <td className="py-1 pr-2">
                    <span className="flex items-center justify-end gap-2">
                      <EvidenceChip number={collected.ofItem(id)} />
                      <IconButton
                        label="Salvar como evidência"
                        onClick={() => void saveMessage(caseId, id)}
                      >
                        <EvidenceIcon />
                      </IconButton>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p role="status" className="mt-3 text-sm text-text-secondary">
          {found.length === 1 ? "1 linha" : `${String(found.length)} linhas`}
        </p>
        {found.length > limit && (
          <Button
            onClick={() => {
              setLimit(limit + PAGE);
            }}
          >
            Mostrar mais
          </Button>
        )}
      </div>
    </section>
  );
}

export function TracesApp({ windowId }: ApplicationProps) {
  const wanted = useDesktop((state) => state.windows[windowId]?.params?.table);
  const data = useLive("traces", load);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para examinar os aparelhos.</NoCase>;
  const selected = data.list.find(({ id }) => id === wanted) ?? data.list[0];
  if (!selected) {
    return (
      <Message art={TracesObject}>
        <p>Nenhum aparelho que você recebeu guardou registros próprios até agora.</p>
      </Message>
    );
  }
  const devices = [...new Set(data.list.map(({ deviceName }) => deviceName))];
  return (
    <div className="flex h-full">
      <nav
        aria-label="Registros dos aparelhos"
        className="w-52 shrink-0 space-y-3 overflow-auto border-r border-border p-2"
      >
        {devices.map((name) => (
          <section key={name} aria-label={name}>
            <h3 className="px-3 py-1 font-serif text-sm font-bold wrap-anywhere">{name}</h3>
            {data.list
              .filter(({ deviceName }) => deviceName === name)
              .map(({ id, title }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === selected.id}
                  onClick={() => {
                    useDesktop.getState().setDetails(windowId, { params: { table: id } });
                  }}
                  className={`row w-full px-3 py-2 text-left text-sm wrap-anywhere ${id === selected.id ? "bg-selected font-semibold" : ""}`}
                >
                  {title}
                </button>
              ))}
          </section>
        ))}
      </nav>
      <Trace key={selected.id} caseId={data.caseId} table={selected} hasWeb={data.hasWeb} />
    </div>
  );
}
