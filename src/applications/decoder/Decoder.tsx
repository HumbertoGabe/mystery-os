import { useEffect, useId, useMemo, useState } from "react";
import { cases, investigation, miniGames } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { earn } from "../../desktop/minigames/earn.ts";
import { notify } from "../../desktop/notifications.tsx";
import { usePreferences } from "../../desktop/preferences.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import {
  codecs,
  decodeSteps,
  needsKey,
  type Codec,
  type CodecResult,
  type CodecStep,
} from "../../services/forensics/codecs.ts";
import { formatRow, ROW_BYTES } from "../../services/forensics/hex.ts";
import type { Finding } from "../../services/evidence/types.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, IconButton, inputStyle } from "../../shared/components/controls.tsx";
import { CloseIcon, LockIcon } from "../../shared/components/icons.tsx";
import { CipherWheelObject } from "../../shared/components/objects.tsx";
import { decodeUtf8, formatSize } from "../../shared/text.ts";
import { saveFinding, saveFindingTo } from "../investigation-actions.ts";
import { Examination } from "../Examination.tsx";
import { createNote, placeOf } from "../notepad/autosave.ts";

const labels: Record<Codec, string> = {
  base64: "Base64",
  hex: "Hexadecimal",
  xor: "XOR",
  caesar: "César",
  vigenere: "Vigenère",
};
const keyHints: Partial<Record<Codec, string>> = {
  xor: "Texto ou bytes, como 0x2A",
  caesar: "Número de letras",
  vigenere: "Palavra",
};
const badInput: Partial<Record<Codec, string>> = {
  base64: "o texto não é Base64",
  hex: "o texto não são pares de 0 a 9 e A a F",
};
const MAX_STEPS = 8;
/** A larger text would make typing slow. The whole file is still decoded. */
const MAX_EDITABLE = 200_000;
const SHOWN_BYTES = 4096;
const SHOWN_CHARS = 100_000;
const MAX_FINDING = 5000;

function explain(result: CodecResult, steps: CodecStep[]): string {
  if (result.ok) return "";
  const { code, step } = result.error;
  const codec = steps[step]?.codec ?? "base64";
  const reason =
    code === "BAD_INPUT"
      ? (badInput[codec] ?? "o conteúdo não é texto")
      : `falta uma chave válida (${(keyHints[codec] ?? "").toLowerCase()})`;
  return `Etapa ${String(step + 1)}, ${labels[codec]}: ${reason}.`;
}

function hexRows(bytes: Uint8Array): string {
  const rows: string[] = [];
  const end = Math.min(bytes.length, SHOWN_BYTES);
  for (let offset = 0; offset < end; offset += ROW_BYTES) rows.push(formatRow(bytes, offset));
  return rows.join("\n");
}

/** One mini-game opens a text for good, even if a piece of it is cut or the steps change. */
function useEarned(input: Uint8Array, typed: string | null, file?: Uint8Array) {
  const isOn = usePreferences((state) => state.hasMiniGames);
  const [won, setWon] = useState<string[]>([]);
  const [hasWonFile, setHasWonFile] = useState(false);
  const isKnown = useLive(`decoded:${typed ?? ""}:${String(typed === null)}`, () =>
    miniGames.isSolved("decode", input),
  );
  const isFileKnown =
    useLive("decoded-file", () =>
      file ? miniGames.isSolved("decode", file) : Promise.resolve(false),
    ) ?? false;
  const isRelated =
    typed !== null && won.some((text) => typed.includes(text) || text.includes(typed));
  return {
    isEarned: !isOn || isKnown === true || isRelated,
    isFileEarned: hasWonFile || isFileKnown,
    play: async () => {
      if (!(await earn("decode", input))) return;
      if (typed === null) setHasWonFile(true);
      else setWon((texts) => [...texts, typed]);
    },
  };
}

function Workbench({ file, bytes }: { file?: VirtualFile; bytes?: Uint8Array }) {
  const fileText = useMemo(() => {
    if (!bytes || bytes.length > MAX_EDITABLE) return null;
    return decodeUtf8(bytes);
  }, [bytes]);
  const inputId = useId();
  /** Null while the input is the file as it is. */
  const [typed, setTyped] = useState<string | null>(bytes ? null : "");
  const [steps, setSteps] = useState<CodecStep[]>([{ codec: "base64" }]);
  const [target, setTarget] = useState("");
  const active = useLive("active-case", () => cases.active());
  const evidence =
    useLive(`decoder-evidence:${active?.id ?? ""}`, () =>
      active ? investigation.list(active.id) : Promise.resolve([]),
    ) ?? [];

  const input = useMemo(
    () => (typed === null ? (bytes ?? new Uint8Array()) : new TextEncoder().encode(typed)),
    [typed, bytes],
  );
  const result = useMemo(() => decodeSteps(input, steps), [input, steps]);
  const output = result.ok ? result.value : null;
  const text = useMemo(() => output && decodeUtf8(output), [output]);
  const canDecode = output !== null && output.length > 0 && steps.length > 0;
  // An excerpt counts. Something else that was typed says nothing about the file.
  const isFromFile = typed === null || (typed !== "" && fileText?.includes(typed) === true);

  const { isEarned, isFileEarned, play } = useEarned(input, typed, bytes);
  const hasOutput = canDecode && (isEarned || (isFromFile && isFileEarned));

  const fileId = file?.id;
  useEffect(() => {
    if (fileId === undefined || !hasOutput || !isFromFile) return;
    investigation.analyzed(fileId, "decoder").catch(reportStorageFailure);
  }, [fileId, hasOutput, isFromFile]);

  const change = (index: number, step: CodecStep) => {
    setSteps(steps.map((old, at) => (at === index ? step : old)));
  };

  const canUseFile = file !== undefined && isFromFile;
  const chosen = evidence.find(({ id }) => id === target);
  const finding = (): Finding => ({
    tool: "decoder",
    label: steps
      .map(({ codec, key }) => labels[codec] + (needsKey(codec) ? ` (${key ?? ""})` : ""))
      .join(" → "),
    value: (text ?? hexRows(output ?? new Uint8Array())).slice(0, MAX_FINDING),
  });
  const save = () => {
    if (chosen) void saveFindingTo(chosen.id, finding());
    else if (canUseFile) void saveFinding(file.id, finding());
  };
  const saveNote = async () => {
    const note = await createNote(new TextEncoder().encode(text ?? ""));
    if (!note) return;
    notify("Nota salva", `${note.name}, ${placeOf(note)}.`, {
      onOpen: () => {
        openEntry(note);
      },
    });
  };

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto p-4 text-sm">
      <section aria-label="Entrada" className="flex flex-col gap-1">
        <label className="text-text-secondary" htmlFor={inputId}>
          {file && isFromFile ? `Conteúdo de ${file.name}` : "Texto digitado"}
        </label>
        {typed === null && fileText === null ? (
          <p className="flex items-center gap-3 rounded-lg border border-border bg-background p-2">
            <span className="flex-1">
              O arquivo inteiro será decodificado ({formatSize(input.length)}).
            </span>
            <Button
              onClick={() => {
                setTyped("");
              }}
            >
              Digitar outro texto
            </Button>
          </p>
        ) : (
          <textarea
            id={inputId}
            rows={4}
            spellCheck={false}
            value={typed ?? fileText ?? ""}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            className={`${inputStyle} resize-y font-mono text-[0.8125rem]`}
          />
        )}
      </section>

      <section aria-label="Etapas" className="flex flex-col gap-2">
        <h3 className="text-text-secondary">Etapas</h3>
        <ol className="flex flex-col gap-2">
          {steps.map((step, index) => (
            <li key={index} className="flex items-center gap-2">
              <span className="w-5 text-right text-text-secondary tabular-nums">{index + 1}</span>
              <select
                aria-label={`Etapa ${String(index + 1)}`}
                value={step.codec}
                onChange={(event) => {
                  const codec = codecs.find((one) => one === event.target.value);
                  if (codec) change(index, { codec });
                }}
                className={`${inputStyle} w-40`}
              >
                {codecs.map((codec) => (
                  <option key={codec} value={codec}>
                    {labels[codec]}
                  </option>
                ))}
              </select>
              {needsKey(step.codec) && (
                <input
                  aria-label={`Chave da etapa ${String(index + 1)}`}
                  placeholder={keyHints[step.codec]}
                  autoComplete="off"
                  spellCheck={false}
                  value={step.key ?? ""}
                  onChange={(event) => {
                    change(index, { ...step, key: event.target.value });
                  }}
                  className={`${inputStyle} w-56 font-mono`}
                />
              )}
              {steps.length > 1 && (
                <IconButton
                  label={`Remover a etapa ${String(index + 1)}`}
                  onClick={() => {
                    setSteps(steps.filter((_, at) => at !== index));
                  }}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </li>
          ))}
        </ol>
        <Button
          className="self-start"
          disabled={steps.length >= MAX_STEPS}
          onClick={() => {
            setSteps([...steps, { codec: "base64" }]);
          }}
        >
          Adicionar etapa
        </Button>
      </section>

      <section aria-label="Resultado" className="flex min-h-32 flex-1 flex-col gap-1">
        <h3 className="text-text-secondary">Resultado</h3>
        {input.length > 0 && !result.ok && (
          <p role="status" className="text-warning">
            {explain(result, steps)}
          </p>
        )}
        {canDecode && text === null && (
          <p className="text-warning">
            O resultado não é texto. Pode faltar uma etapa, ou a chave está errada.
          </p>
        )}
        {canDecode && !hasOutput && (
          <div className="grid flex-1 place-content-center justify-items-center gap-3 rounded-lg border border-dashed border-border p-4 text-center">
            <LockIcon className="size-8 text-accent" />
            <p className="text-text-secondary">O conteúdo ainda está embaralhado.</p>
            <Button
              tone="primary"
              onClick={() => {
                play().catch(reportStorageFailure);
              }}
            >
              Decifrar
            </Button>
          </div>
        )}
        {hasOutput && (
          <output className="min-h-16 flex-1 overflow-auto rounded-lg border border-success/70 bg-background p-3 font-mono text-[0.8125rem] leading-6 text-success wrap-anywhere whitespace-pre-wrap select-text">
            {text === null ? hexRows(output) : text.slice(0, SHOWN_CHARS)}
          </output>
        )}
      </section>

      {hasOutput && (
        <footer className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-0 items-center gap-2 text-text-secondary">
            Veio de
            <select
              value={chosen ? target : ""}
              onChange={(event) => {
                setTarget(event.target.value);
              }}
              className={`${inputStyle} max-w-64`}
            >
              <option value="">{canUseFile ? file.name : "Escolha uma evidência"}</option>
              {evidence.map(({ id, number, title }) => (
                <option key={id} value={id}>
                  {number}. {title}
                </option>
              ))}
            </select>
          </label>
          <Button tone="primary" disabled={!chosen && !canUseFile} onClick={save}>
            Salvar achado
          </Button>
          {text !== null && (
            <Button
              onClick={() => {
                saveNote().catch(reportStorageFailure);
              }}
            >
              Salvar como nota
            </Button>
          )}
        </footer>
      )}
    </div>
  );
}

export function Decoder({ windowId }: ApplicationProps) {
  const hasFile = useDesktop((state) => state.windows[windowId]?.params?.fileId !== undefined);
  const [isChoosing, setIsChoosing] = useState(hasFile);
  // Text that was typed needs no file, so this tool starts without asking for one.
  if (!hasFile && !isChoosing) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex border-b border-border px-3 py-2">
          <Button
            onClick={() => {
              setIsChoosing(true);
            }}
          >
            Escolher um arquivo
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <Workbench />
        </div>
      </div>
    );
  }
  return (
    <Examination
      windowId={windowId}
      art={CipherWheelObject}
      prompt="Escolha o arquivo com o texto que você quer decodificar."
    >
      {({ file, bytes }) => <Workbench key={file.blobId} file={file} bytes={bytes} />}
    </Examination>
  );
}
