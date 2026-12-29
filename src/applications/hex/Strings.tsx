import { useEffect, useMemo, useState } from "react";
import { investigation } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { formatOffset } from "../../services/forensics/hex.ts";
import { findStrings } from "../../services/forensics/strings.ts";
import { foldText } from "../../services/vfs/names.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import { saveFinding } from "../investigation-actions.ts";

const SHOWN = 500;

type StringsProps = {
  fileId: string;
  bytes: Uint8Array;
  onShow: (start: number, end: number) => void;
};

export function Strings({ fileId, bytes, onShow }: StringsProps) {
  const [filter, setFilter] = useState("");
  const all = useMemo(() => findStrings(bytes), [bytes]);
  const found = useMemo(() => {
    const wanted = foldText(filter);
    return wanted === "" ? all : all.filter(({ text }) => foldText(text).includes(wanted));
  }, [all, filter]);

  useEffect(() => {
    investigation.analyzed(fileId, "strings").catch(reportStorageFailure);
  }, [fileId]);

  if (all.length === 0) {
    const value = "Nenhum texto legível neste arquivo.";
    return (
      <Message>
        <p>{value}</p>
        <Button
          onClick={() =>
            void saveFinding(fileId, { tool: "strings", label: "Textos do arquivo", value })
          }
        >
          Salvar achado
        </Button>
      </Message>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border p-2 text-xs text-text-secondary">
        <input
          type="search"
          aria-label="Filtrar textos"
          placeholder="Filtrar"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
          className={`${inputStyle} w-56`}
        />
        <span>
          {found.length > SHOWN
            ? `${String(SHOWN)} de ${found.length.toLocaleString("pt-BR")}. Filtre para ver os outros.`
            : `${String(found.length)} ${found.length === 1 ? "texto" : "textos"}`}
        </span>
      </div>
      <ul aria-label="Textos do arquivo" className="min-h-0 flex-1 overflow-auto px-4 py-2">
        {found.slice(0, SHOWN).map(({ offset, text }) => (
          <li key={offset} className="flex items-center gap-4 border-b border-border/50 py-1">
            <button
              type="button"
              title="Ver nos bytes"
              onClick={() => {
                onShow(offset, offset + new TextEncoder().encode(text).length - 1);
              }}
              className="font-mono text-[0.8125rem] text-accent hover:underline"
            >
              {formatOffset(offset)}
            </button>
            <span className="min-w-0 flex-1 font-mono text-[0.8125rem] wrap-anywhere whitespace-pre-wrap select-text">
              {text}
            </span>
            <Button
              onClick={() =>
                void saveFinding(fileId, {
                  tool: "strings",
                  label: `Texto em ${formatOffset(offset)}`,
                  value: text,
                })
              }
            >
              Salvar achado
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
