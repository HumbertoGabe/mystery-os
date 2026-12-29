import { useState } from "react";
import type { FoundDeleted } from "../../case-engine/recovery.ts";
import { cases, recovery } from "../../case-engine/workspace.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button, IconButton, Message } from "../../shared/components/controls.tsx";
import { UpIcon } from "../../shared/components/icons.tsx";
import { ShredderObject } from "../../shared/components/objects.tsx";
import { formatDateTime, formatSize } from "../../shared/text.ts";
import { recoverFile } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";

function stateOf({ pieces, lostBytes }: FoundDeleted): string {
  const lost =
    lostBytes > 0
      ? `Parte foi gravada por cima: ${formatSize(lostBytes)} perdidos.`
      : "Nada foi gravado por cima.";
  return pieces ? `Em ${String(pieces.length)} pedaços, fora de ordem. ${lost}` : lost;
}

type PiecesProps = { pieces: string[]; order: number[]; onOrder: (order: number[]) => void };

function Pieces({ pieces, order, onOrder }: PiecesProps) {
  const swap = (at: number, other: number) => {
    const next = [...order];
    [next[at], next[other]] = [next[other] ?? 0, next[at] ?? 0];
    onOrder(next);
  };
  return (
    <ol aria-label="Pedaços" className="mt-3 space-y-1.5">
      {order.map((index, at) => (
        <li key={index} className="flex items-stretch gap-2">
          <pre className="min-w-0 flex-1 rounded-sm bg-elevated px-3 py-2 font-mono text-sm whitespace-pre-wrap wrap-anywhere">
            {pieces[index]}
          </pre>
          <span className="flex shrink-0 flex-col justify-center">
            <IconButton
              label={`Subir pedaço ${String(at + 1)}`}
              disabled={at === 0}
              onClick={() => {
                swap(at, at - 1);
              }}
            >
              <UpIcon />
            </IconButton>
            <IconButton
              label={`Descer pedaço ${String(at + 1)}`}
              disabled={at === order.length - 1}
              className="[&_svg]:rotate-180"
              onClick={() => {
                swap(at, at + 1);
              }}
            >
              <UpIcon />
            </IconButton>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Deleted({ caseId, file }: { caseId: string; file: FoundDeleted }) {
  const { id, name, path, deletedAt, timeZone, size, pieces, isRecovered } = file;
  const [order, setOrder] = useState(() => (pieces ?? [""]).map((_, index) => index));
  return (
    <li aria-label={name} className="paper sheet rounded-sm p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-56 flex-1">
          <h4 className="font-semibold wrap-anywhere">{name}</h4>
          <p className="text-sm text-text-secondary wrap-anywhere">
            Estava em {path || "nenhuma pasta"}. Apagado em {formatDateTime(deletedAt, timeZone)}.{" "}
            {formatSize(size)}.
          </p>
          <p className="mt-1 text-sm">{stateOf(file)}</p>
          {isRecovered && (
            <p className="mt-1 text-sm font-semibold">Já recuperado na pasta do caso.</p>
          )}
        </div>
        <Button onClick={() => void recoverFile(caseId, id, order)}>
          {pieces ? "Juntar e recuperar" : isRecovered ? "Recuperar de novo" : "Recuperar"}
        </Button>
      </div>
      {pieces && <Pieces {...{ pieces, order }} onOrder={setOrder} />}
    </li>
  );
}

async function load() {
  const active = await cases.active();
  return active && { caseId: active.id, list: await recovery.list(active.id) };
}

export function RecoveryApp() {
  const data = useLive("recovery", load);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para procurar arquivos apagados.</NoCase>;
  const { caseId, list } = data;
  if (list.length === 0) {
    return (
      <Message art={ShredderObject}>
        <p>Nenhum arquivo apagado nos aparelhos que você recebeu até agora.</p>
      </Message>
    );
  }
  const devices = [...new Set(list.map(({ deviceName }) => deviceName))];
  return (
    <div className="h-full space-y-6 overflow-auto p-5">
      {devices.map((name) => (
        <section key={name} aria-label={name}>
          <h3 className="font-serif text-lg font-bold wrap-anywhere">{name}</h3>
          <ul className="cascade mt-2 space-y-3">
            {list
              .filter(({ deviceName }) => deviceName === name)
              .map((file) => (
                <Deleted key={file.id} caseId={caseId} file={file} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
