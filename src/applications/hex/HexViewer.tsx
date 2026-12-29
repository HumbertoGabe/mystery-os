import { useEffect, useMemo, useState } from "react";
import { investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import {
  formatByte,
  formatOffset,
  indexOfBytes,
  parseHex,
  printable,
  ROW_BYTES,
} from "../../services/forensics/hex.ts";
import { describeType } from "../../services/forensics/signatures.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import { MicroscopeObject } from "../../shared/components/objects.tsx";
import { saveFinding } from "../investigation-actions.ts";
import { Examination } from "../Examination.tsx";
import { HexGrid, type ByteRange } from "./HexGrid.tsx";
import { Strings } from "./Strings.tsx";

/** Rows left above what was found, so that it is not glued to the edge. */
const CONTEXT_ROWS = 3;
const MAX_FINDING_BYTES = 64;

function FileBytes({ file, bytes }: { file: VirtualFile; bytes: Uint8Array }) {
  const [tab, setTab] = useState<"bytes" | "strings">("bytes");
  const [topRow, setTopRow] = useState(0);
  const [selection, setSelection] = useState<ByteRange | null>(null);
  const [position, setPosition] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"text" | "hex">("text");
  const [problem, setProblem] = useState("");
  /** What was looked for and is not in the file, which may be worth saving. */
  const [absent, setAbsent] = useState<string | null>(null);
  const type = useMemo(() => describeType(file.name, bytes), [file.name, bytes]);

  useEffect(() => {
    const record = async () => {
      await investigation.analyzed(file.id, "hex");
      await investigation.analyzed(file.id, "signature");
    };
    record().catch(reportStorageFailure);
  }, [file.id]);

  const show = (start: number, end: number) => {
    setAbsent(null);
    setTab("bytes");
    setProblem("");
    setSelection({ start, end });
    setTopRow(Math.max(0, Math.floor(start / ROW_BYTES) - CONTEXT_ROWS));
  };

  const go = () => {
    // Hexadecimal, like the column on the left.
    const digits = /^(?:0x)?([0-9a-f]{1,8})h?$/i.exec(position.trim())?.[1];
    const offset = digits === undefined ? bytes.length : parseInt(digits, 16);
    setAbsent(null);
    if (offset < bytes.length) show(offset, offset);
    else setProblem("Essa posição não existe neste arquivo.");
  };

  const search = () => {
    setAbsent(null);
    const wanted = mode === "text" ? new TextEncoder().encode(query) : parseHex(query);
    if (!wanted) {
      setProblem("Escreva os bytes em pares, como 50 4B 03 04.");
      return;
    }
    if (wanted.length === 0) return;
    const after = selection ? indexOfBytes(bytes, wanted, selection.start + 1) : -1;
    const at = after === -1 ? indexOfBytes(bytes, wanted) : after;
    if (at === -1) {
      setProblem("Nada encontrado.");
      setAbsent(query);
    } else show(at, at + wanted.length - 1);
  };

  const saveSelection = ({ start, end }: ByteRange) => {
    const chosen = Array.from(bytes.subarray(start, Math.min(end + 1, start + MAX_FINDING_BYTES)));
    const value = `${chosen.map(formatByte).join(" ")}  ${chosen.map(printable).join("")}`;
    void saveFinding(file.id, { tool: "hex", label: `Bytes em ${formatOffset(start)}`, value });
  };

  const selected = selection ? selection.end - selection.start + 1 : 0;
  return (
    <div className="flex h-full flex-col text-sm">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2">
        <p className="min-w-0 flex-1 wrap-anywhere">
          <span className="text-text-secondary">Tipo pelo conteúdo: </span>
          <span className="font-medium">{type}</span>
        </p>
        <Button
          aria-label="Salvar achado: tipo pelo conteúdo"
          onClick={() =>
            void saveFinding(file.id, {
              tool: "signature",
              label: "Tipo pelo conteúdo",
              value: type,
            })
          }
        >
          Salvar achado
        </Button>
        <div role="group" aria-label="Mostrar" className="flex">
          <Button
            aria-pressed={tab === "bytes"}
            className="rounded-r-none aria-pressed:bg-elevated aria-pressed:text-accent"
            onClick={() => {
              setTab("bytes");
            }}
          >
            Bytes
          </Button>
          <Button
            aria-pressed={tab === "strings"}
            className="rounded-l-none border-l-0 aria-pressed:bg-elevated aria-pressed:text-accent"
            onClick={() => {
              setTab("strings");
            }}
          >
            Textos
          </Button>
        </div>
      </div>
      {tab === "strings" ? (
        <div className="min-h-0 flex-1">
          <Strings fileId={file.id} bytes={bytes} onShow={show} />
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 border-b border-border px-4 py-2">
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                go();
              }}
            >
              <input
                aria-label="Posição em hexadecimal"
                placeholder="Posição"
                value={position}
                onChange={(event) => {
                  setPosition(event.target.value);
                }}
                className={`${inputStyle} w-24 font-mono`}
              />
              <Button type="submit">Ir</Button>
            </form>
            <form
              className="flex min-w-0 flex-1 gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                search();
              }}
            >
              <select
                aria-label="Procurar por"
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value === "hex" ? "hex" : "text");
                }}
                className={inputStyle}
              >
                <option value="text">Texto</option>
                <option value="hex">Bytes</option>
              </select>
              <input
                aria-label="O que procurar"
                placeholder={mode === "text" ? "Procurar texto" : "50 4B 03 04"}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
                className={`${inputStyle} min-w-0 flex-1 font-mono`}
              />
              <Button type="submit">Próximo</Button>
            </form>
          </div>
          <div className="min-h-0 flex-1 py-2">
            {bytes.length === 0 ? (
              <Message>Este arquivo está vazio.</Message>
            ) : (
              <HexGrid
                bytes={bytes}
                topRow={topRow}
                onTopRow={setTopRow}
                selection={selection}
                onSelect={(range) => {
                  setAbsent(null);
                  setProblem("");
                  setSelection(range);
                }}
              />
            )}
          </div>
          <div className="flex h-11 items-center gap-3 border-t border-border px-4 text-xs text-text-secondary">
            <p role="status" className={`flex-1 ${problem === "" ? "" : "text-warning"}`}>
              {problem ||
                (selection
                  ? `${String(selected)} ${selected === 1 ? "byte" : "bytes"} em ${formatOffset(selection.start)}`
                  : `${bytes.length.toLocaleString("pt-BR")} bytes. Clique em um byte e use Shift para marcar vários.`)}
            </p>
            {absent !== null && (
              <Button
                aria-label="Salvar achado: nada encontrado"
                onClick={() =>
                  void saveFinding(file.id, {
                    tool: "hex",
                    label: `Procurar “${absent}”`,
                    value: "Nada encontrado.",
                  })
                }
              >
                Salvar achado
              </Button>
            )}
            {selection && absent === null && (
              <Button
                aria-label="Salvar achado: bytes marcados"
                onClick={() => {
                  saveSelection(selection);
                }}
              >
                Salvar achado
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function HexViewer({ windowId }: ApplicationProps) {
  return (
    <Examination
      windowId={windowId}
      art={MicroscopeObject}
      prompt="Escolha o arquivo. Os bytes mostram o que ele é de verdade."
    >
      {({ file, bytes }) => <FileBytes key={file.blobId} file={file} bytes={bytes} />}
    </Examination>
  );
}
