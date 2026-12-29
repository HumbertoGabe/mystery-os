import { useEffect, useRef } from "react";
import { storedId } from "../../case-engine/ids.ts";
import type { SheetList } from "../../case-engine/schemas.ts";
import type { VisibleSheet } from "../../case-engine/sheets.ts";
import { cases, sheets } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { VirtualEntry } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { inputStyle, Message, NewMark } from "../../shared/components/controls.tsx";
import { SheetsObject } from "../../shared/components/objects.tsx";
import { NoCase } from "../NoCase.tsx";
import { Picture } from "./Picture.tsx";

async function load() {
  const active = await cases.active();
  if (!active) return null;
  const state = await sheets.list(active.id);
  const pictures = new Map<string, VirtualEntry>();
  for (const { id, itemId } of state?.sheets ?? []) {
    const file = itemId === undefined ? undefined : await vfs.get(storedId(active.id, itemId));
    if (file?.ok) pictures.set(id, file.value);
  }
  return { caseId: active.id, isClosed: active.status === "closed", state, pictures };
}

type CardProps = {
  sheet: VisibleSheet;
  lists: SheetList[];
  picture: VirtualEntry | undefined;
  isClosed: boolean;
  isWanted: boolean;
  onChoose: (listIndex: number, optionId: string | null) => void;
};

function SheetCard({ sheet, lists, picture, isClosed, isWanted, onChoose }: CardProps) {
  const { title, choices, isConfirmed, isNew } = sheet;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isWanted) ref.current?.scrollIntoView({ block: "nearest" });
  }, [isWanted]);
  return (
    <article
      ref={ref}
      aria-label={title}
      className={`paper sheet relative flex h-full flex-col gap-3 rounded-sm p-4 ${isWanted ? "outline-3 outline-accent" : ""}`}
    >
      {picture ? (
        <button
          type="button"
          title={`Abrir ${picture.name}`}
          onClick={() => {
            openEntry(picture);
          }}
          className="grid h-44 justify-items-center overflow-hidden bg-[#33413f]"
        >
          <Picture file={picture} focus={sheet.focus} />
        </button>
      ) : (
        <span className="grid h-14 content-center border-b-2 border-danger/60 font-serif text-3xl font-bold text-text-secondary">
          ?
        </span>
      )}
      <h3 className="flex items-start gap-2 font-serif text-lg leading-6 font-bold wrap-anywhere">
        <span className="min-w-0 flex-1">{title}</span>
        {isNew && <NewMark>Nova</NewMark>}
      </h3>
      <div className="mt-auto space-y-2">
        {lists.map(({ id, label, options }, index) =>
          isConfirmed ? (
            <p key={id} className="text-sm">
              <span className="block text-xs text-text-secondary">{label}</span>
              <strong>{options.find((one) => one.id === choices[index])?.label}</strong>
            </p>
          ) : (
            <label key={id} className="block text-sm">
              <span className="mb-0.5 block text-xs text-text-secondary">{label}</span>
              <select
                value={choices[index] ?? ""}
                disabled={isClosed}
                onChange={({ target }) => {
                  onChoose(index, target.value || null);
                }}
                className={`${inputStyle} w-full`}
              >
                <option value="">Não sei</option>
                {options.map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.label}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
      </div>
      {isConfirmed && (
        <p className="seal self-end rotate-3 rounded-md border-4 border-current px-3 py-0.5 font-serif text-lg font-bold text-success">
          Confirmada
        </p>
      )}
    </article>
  );
}

export function SheetsApp({ windowId }: ApplicationProps) {
  const wanted = useDesktop((state) => state.windows[windowId]?.params?.sheet);
  const data = useLive("sheets", load);
  const caseId = data?.caseId;
  const news = (data?.state?.sheets ?? []).flatMap(({ id, isNew }) => (isNew ? [id] : [])).join(" ");
  useEffect(() => {
    if (caseId === undefined || news === "") return;
    // Long enough to be noticed.
    const timer = setTimeout(() => {
      cases.markSeen(caseId, news.split(" ")).catch(reportStorageFailure);
    }, 4000);
    return () => {
      clearTimeout(timer);
    };
  }, [caseId, news]);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para preencher as fichas.</NoCase>;
  const { state, isClosed, pictures } = data;
  if (!state || state.sheets.length === 0) {
    return (
      <Message art={SheetsObject}>
        <p>Este caso não tem fichas para preencher.</p>
      </Message>
    );
  }
  const { lists, confirmed, nextGroup } = state;
  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border px-5 py-3">
        <p className="font-serif text-lg font-bold" role="status">
          {confirmed === 1 ? "1 ficha confirmada" : `${String(confirmed)} fichas confirmadas`}
        </p>
        <p className="text-sm text-text-secondary">
          {isClosed
            ? "Caso encerrado."
            : nextGroup === 0
              ? "Você sabe quem é todo mundo."
              : `A próxima confirmação vem quando ${String(nextGroup)} estiverem certas ao mesmo tempo.`}
        </p>
      </header>
      <ul className="cascade grid min-h-0 flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] items-stretch gap-5 overflow-auto p-5">
        {state.sheets.map((sheet) => (
          <li key={sheet.id}>
            <SheetCard
              sheet={sheet}
              lists={lists}
              picture={pictures.get(sheet.id)}
              isClosed={isClosed}
              isWanted={sheet.id === wanted}
              onChoose={(listIndex, optionId) => {
                sheets
                  .choose(data.caseId, sheet.id, listIndex, optionId)
                  .catch(reportStorageFailure);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
