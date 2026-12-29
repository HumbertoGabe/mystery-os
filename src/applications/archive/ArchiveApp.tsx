import { useEffect, useState } from "react";
import { showCell } from "../../case-engine/places.ts";
import { MAX_ROWS, type ArchiveTable } from "../../case-engine/tables.ts";
import { cases, investigation, tables } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button, inputStyle, Message, NewMark } from "../../shared/components/controls.tsx";
import { CabinetObject } from "../../shared/components/objects.tsx";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";

type SearchProps = { caseId: string; table: ArchiveTable; timeZone: string };

function Found({ caseId, table, timeZone, filters }: SearchProps & { filters: string[] }) {
  const collected = useCollected();
  const key = `${table.id}:${filters.join("\n")}`;
  const found = useLive(key, () => tables.find(caseId, table.id, filters));
  const ids = found?.rows.map(({ id }) => id).join(" ") ?? "";
  useEffect(() => {
    if (ids !== "") {
      investigation.openedMessages(caseId, ids.split(" ")).catch(reportStorageFailure);
    }
  }, [caseId, ids]);
  if (!found) return null;
  const { rows, total, isVague } = found;
  return (
    <>
      <p role="status" className="my-4 text-sm text-text-secondary">
        {isVague
          ? "Escreva pelo menos três letras em algum campo."
          : total > MAX_ROWS
            ? `${String(total)} registros. Preencha mais um campo para ver quais são.`
            : total === 0
              ? "Nenhum registro."
              : total === 1
                ? "1 registro"
                : `${String(total)} registros`}
      </p>
      <ul className="cascade space-y-4">
        {rows.map(({ id, cells }) => (
          <li key={id} className="paper sheet rounded-sm p-4">
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-6 gap-y-2.5">
              {table.columns.map((column, index) => (
                <div key={index}>
                  <dt className="text-xs text-text-secondary">{column.label}</dt>
                  <dd className="font-semibold wrap-anywhere select-text">
                    {showCell(column, cells[index] ?? "", timeZone) || "Não consta"}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex items-center gap-3">
              <Button onClick={() => void saveMessage(caseId, id)}>Salvar como evidência</Button>
              <EvidenceChip number={collected.ofItem(id)} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function TableSearch({ caseId, table, timeZone }: SearchProps) {
  const [typed, setTyped] = useState(() => table.columns.map(() => ""));
  const [filters, setFilters] = useState<string[]>();
  return (
    <section aria-label={table.title} className="min-w-0 flex-1 overflow-auto p-5">
      <h3 className="font-serif text-xl font-bold">{table.title}</h3>
      <p className="mt-1 max-w-[70ch] text-sm text-text-secondary">{table.description}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setFilters(typed);
        }}
        className="mt-4"
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3">
          {table.columns.map(({ label, type }, index) => (
            <label key={index} className="block text-sm">
              <span className="mb-0.5 block text-xs text-text-secondary">{label}</span>
              <input
                autoComplete="off"
                placeholder={type === "time" ? "dd/mm/aaaa" : undefined}
                value={typed[index] ?? ""}
                onChange={({ target }) => {
                  setTyped(typed.map((one, at) => (at === index ? target.value : one)));
                }}
                className={`${inputStyle} w-full`}
              />
            </label>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Button type="submit" tone="primary">
            Consultar
          </Button>
          <Button
            onClick={() => {
              setTyped(table.columns.map(() => ""));
              setFilters(undefined);
            }}
          >
            Limpar
          </Button>
        </div>
      </form>
      {filters && <Found {...{ caseId, table, timeZone, filters }} />}
    </section>
  );
}

async function load() {
  const active = await cases.active();
  if (!active) return null;
  return {
    caseId: active.id,
    timeZone: active.briefing.timeZone,
    list: await tables.archive(active.id),
  };
}

export function ArchiveApp({ windowId }: ApplicationProps) {
  const wanted = useDesktop((state) => state.windows[windowId]?.params?.table);
  const data = useLive("archive", load);
  const selected = data?.list.find(({ id }) => id === wanted) ?? data?.list[0];
  const caseId = data?.caseId;
  const newId = selected?.isNew ? selected.id : undefined;
  useEffect(() => {
    if (caseId !== undefined && newId !== undefined) {
      cases.markSeen(caseId, [newId]).catch(reportStorageFailure);
    }
  }, [caseId, newId]);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para consultar o arquivo.</NoCase>;
  if (!selected) {
    return (
      <Message art={CabinetObject}>
        <p>O arquivo não tem registros sobre este caso até agora.</p>
      </Message>
    );
  }
  return (
    <div className="flex h-full">
      <nav
        aria-label="Registros do arquivo"
        className="w-52 shrink-0 space-y-1 overflow-auto border-r border-border p-2"
      >
        {data.list.map(({ id, title, isNew }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === selected.id}
            onClick={() => {
              useDesktop.getState().showIn(applicationIds.archive, { table: id });
            }}
            className={`row flex w-full items-start gap-2 px-3 py-2 text-left text-sm ${id === selected.id ? "bg-selected font-semibold" : ""}`}
          >
            <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>
            {isNew && <NewMark>Novo</NewMark>}
          </button>
        ))}
      </nav>
      <TableSearch key={selected.id} caseId={data.caseId} table={selected} timeZone={data.timeZone} />
    </div>
  );
}
