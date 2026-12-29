import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { investigation } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { typeOf } from "../../desktop/entries.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { compareTexts, firstDifference, type Part } from "../../services/forensics/compare.ts";
import { isPdf, readPdfText } from "../../services/forensics/pdf.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { Button, IconButton, Message } from "../../shared/components/controls.tsx";
import { CloseIcon } from "../../shared/components/icons.tsx";
import { ScalesObject } from "../../shared/components/objects.tsx";
import { decodeUtf8, formatSize } from "../../shared/text.ts";
import { FilePicker } from "../FilePicker.tsx";
import { saveFinding } from "../investigation-actions.ts";
import { imageExtensions } from "../viewer/extensions.ts";

type Side = { file: VirtualFile; bytes: Uint8Array };

async function read(fileId: string | undefined): Promise<Side | null> {
  if (fileId === undefined) return null;
  const entry = await vfs.get(fileId);
  const bytes = await vfs.read(fileId);
  return entry.ok && bytes.ok && entry.value.kind === "file"
    ? { file: entry.value, bytes: bytes.value }
    : null;
}

const imageModes = { side: "Lado a lado", over: "Uma sobre a outra", difference: "Só o que mudou" };
type ImageMode = keyof typeof imageModes;

type PictureProps = { side: Side; className: string; style?: CSSProperties };

function Picture({ side: { file, bytes }, className, style }: PictureProps) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const type = extensionOf(file.name) === "svg" ? "image/svg+xml" : "";
    const url = URL.createObjectURL(new Blob([bytes.slice()], { type }));
    if (ref.current) ref.current.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
    // The bytes of a blob never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.blobId]);
  return <img ref={ref} alt={file.name} className={className} style={style} />;
}

function Images({ a, b }: { a: Side; b: Side }) {
  const [mode, setMode] = useState<ImageMode>("side");
  const [amount, setAmount] = useState(50);
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 gap-3 bg-[#1a2928] p-3">
        {mode === "side" ? (
          [a, b].map((side, index) => (
            <div key={index} className="grid min-w-0 flex-1 place-items-center">
              <Picture side={side} className="max-h-full max-w-full object-contain" />
            </div>
          ))
        ) : (
          <div className="relative isolate min-w-0 flex-1">
            <Picture side={a} className="absolute inset-0 size-full object-contain" />
            <Picture
              side={b}
              className="absolute inset-0 size-full object-contain"
              style={mode === "over" ? { opacity: amount / 100 } : { mixBlendMode: "difference" }}
            />
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-border p-2 text-xs">
        {(Object.keys(imageModes) as ImageMode[]).map((key) => (
          <Button
            key={key}
            aria-pressed={mode === key}
            tone={mode === key ? "primary" : "quiet"}
            onClick={() => {
              setMode(key);
            }}
          >
            {imageModes[key]}
          </Button>
        ))}
        {mode === "over" && (
          <label className="ml-2 flex items-center gap-2 text-text-secondary">
            Segunda imagem
            <input
              type="range"
              min={0}
              max={100}
              value={amount}
              onChange={({ target }) => {
                setAmount(Number(target.value));
              }}
              className="w-40 accent-accent"
            />
          </label>
        )}
        {mode === "difference" && (
          <p className="ml-2 text-text-secondary">Preto quer dizer igual.</p>
        )}
      </footer>
    </div>
  );
}

function Line({ parts, tone }: { parts: Part[] | null; tone: string }) {
  return (
    <td className="w-1/2 border-r border-border px-3 py-0.5 align-top last:border-r-0">
      <pre className="font-mono text-[0.8125rem] leading-6 whitespace-pre-wrap wrap-anywhere select-text">
        {parts?.map(({ text, isChanged }, index) =>
          isChanged ? (
            <mark key={index} className={`rounded-[2px] text-inherit ${tone}`}>
              {text}
            </mark>
          ) : (
            text
          ),
        )}
      </pre>
    </td>
  );
}

const MAX_ROWS = 2000;

function Texts({ one, other }: { one: string; other: string }) {
  const [onlyChanges, setOnlyChanges] = useState(false);
  const rows = useMemo(() => compareTexts(one, other), [one, other]);
  if (!rows) {
    return <Message>Os textos são longos e diferentes demais para comparar linha a linha.</Message>;
  }
  const changes = rows.filter(({ isChanged }) => isChanged).length;
  const shown = (onlyChanges ? rows.filter(({ isChanged }) => isChanged) : rows).slice(0, MAX_ROWS);
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <table className="paper w-full table-fixed rounded-sm">
          <tbody>
            {shown.map(({ left, right, isChanged }, index) => (
              <tr key={index} className={isChanged ? "bg-elevated/50" : ""}>
                <Line parts={left} tone="bg-[#eab9a6]" />
                <Line parts={right} tone="bg-[#b9d8a9]" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer className="flex items-center gap-3 border-t border-border p-2 text-xs">
        <p role="status" className="flex-1 pl-1 text-text-secondary">
          {changes === 0
            ? "Os textos são iguais."
            : changes === 1
              ? "1 linha diferente"
              : `${String(changes)} linhas diferentes`}
        </p>
        <Button
          aria-pressed={onlyChanges}
          disabled={changes === 0}
          onClick={() => {
            setOnlyChanges(!onlyChanges);
          }}
        >
          {onlyChanges ? "Mostrar tudo" : "Só as diferenças"}
        </Button>
      </footer>
    </div>
  );
}

/** Undefined while it reads. Null when some of the two has no text to compare. */
function useTexts(a: Side, b: Side): [string, string] | null | undefined {
  const [texts, setTexts] = useState<[string, string] | null>();
  useEffect(() => {
    let isCurrent = true;
    const read = async ({ bytes }: Side) => {
      const text = isPdf(bytes) ? await readPdfText(bytes) : decodeUtf8(bytes);
      return text === null || text.includes("\0") ? null : text;
    };
    void Promise.all([read(a), read(b)]).then(([one, other]) => {
      if (isCurrent) setTexts(one === null || other === null ? null : [one, other]);
    });
    return () => {
      isCurrent = false;
    };
    // Mounted again for another pair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return texts;
}

function Comparison({ a, b }: { a: Side; b: Side }) {
  const texts = useTexts(a, b);
  useEffect(() => {
    for (const { file } of [a, b]) {
      investigation.analyzed(file.id, "compare").catch(reportStorageFailure);
    }
    // Mounted again for another pair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const isImage = [a, b].every(({ file }) => imageExtensions.includes(extensionOf(file.name)));
  if (isImage) return <Images a={a} b={b} />;
  if (texts === undefined) return null;
  if (texts) return <Texts one={texts[0]} other={texts[1]} />;
  const at = firstDifference(a.bytes, b.bytes);
  return (
    <Message art={ScalesObject}>
      <p>
        {at === null
          ? "Os dois têm exatamente os mesmos bytes."
          : `Diferentes. O primeiro byte diferente é o ${at.toString(16).toUpperCase().padStart(8, "0")}, que o Visualizador hexadecimal encontra.`}
      </p>
    </Message>
  );
}

async function load(a: string | undefined, b: string | undefined) {
  return { a: await read(a), b: await read(b) };
}

export function CompareApp({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const data = useLive(`${params?.a ?? ""}/${params?.b ?? ""}`, () => load(params?.a, params?.b));
  if (!data) return null;
  const { a, b } = data;
  const { setDetails } = useDesktop.getState();
  const first = a ?? b;
  if (!first) {
    return (
      <FilePicker
        art={ScalesObject}
        onPick={(file) => {
          setDetails(windowId, { params: { a: file.id } });
        }}
      >
        Escolha o primeiro arquivo para comparar.
      </FilePicker>
    );
  }
  const drop = (key: "a" | "b") => {
    const kept = key === "a" ? params?.b : params?.a;
    setDetails(windowId, { params: kept === undefined ? {} : { a: kept } });
  };
  const isSame = a && b && firstDifference(a.bytes, b.bytes) === null;
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-border p-2 text-sm">
        {(
          [
            ["a", a],
            ["b", b],
          ] as const
        ).map(([key, side]) => {
          if (!side) {
            return (
              <p key={key} className="min-w-0 flex-1 px-2 text-text-secondary">
                Falta o outro arquivo.
              </p>
            );
          }
          const { icon: Icon } = typeOf(side.file);
          return (
            <div key={key} className="flex min-w-0 flex-1 items-center gap-2 px-1">
              <Icon className="size-7 shrink-0" />
              <span className="min-w-0 flex-1 truncate font-semibold">{side.file.name}</span>
              <span className="shrink-0 text-xs text-text-secondary">
                {formatSize(side.file.size)}
              </span>
              <IconButton
                label={`Tirar ${side.file.name}`}
                onClick={() => {
                  drop(key);
                }}
              >
                <CloseIcon />
              </IconButton>
            </div>
          );
        })}
        {a && b && (
          <Button
            onClick={() =>
              void saveFinding(b.file.id, {
                tool: "compare",
                label: `Comparado com ${a.file.name}`,
                value: isSame ? "Conteúdo igual" : "Conteúdo diferente",
              })
            }
          >
            Salvar achado
          </Button>
        )}
      </header>
      <div className="min-h-0 flex-1">
        {!(a && b) && (
          <FilePicker
            art={ScalesObject}
            onPick={(file) => {
              setDetails(windowId, { params: { a: first.file.id, b: file.id } });
            }}
          >
            {`Escolha o arquivo para comparar com ${first.file.name}.`}
          </FilePicker>
        )}
        {a && b && <Comparison key={`${a.file.blobId}/${b.file.blobId}`} a={a} b={b} />}
      </div>
    </div>
  );
}
