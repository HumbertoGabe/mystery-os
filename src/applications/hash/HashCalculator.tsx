import { useEffect, useState } from "react";
import { investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { sha256 } from "../../services/crypto/hash.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import { CalculatorObject, SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { formatSize } from "../../shared/text.ts";
import { saveFinding } from "../investigation-actions.ts";
import { OpenFilePrompt } from "../OpenFilePrompt.tsx";

const SHA256 = /^[0-9a-f]{64}$/;

function Comparison({ hash, reference }: { hash: string; reference: string }) {
  const wanted = reference.replace(/\s/g, "").toLowerCase();
  if (wanted === "") return null;
  if (!SHA256.test(wanted)) {
    return <p className="text-warning">Um SHA-256 tem 64 caracteres, de 0 a 9 e de A a F.</p>;
  }
  return wanted === hash ? (
    <p className="font-medium text-success">Igual. O conteúdo é o mesmo.</p>
  ) : (
    <p className="font-medium text-danger">Diferente. O conteúdo não é o mesmo.</p>
  );
}

function FileHash({ file, bytes }: { file: VirtualFile; bytes: Uint8Array }) {
  const [hash, setHash] = useState<string>();
  const [reference, setReference] = useState("");

  useEffect(() => {
    let isCurrent = true;
    const calculate = async () => {
      const result = await sha256(bytes);
      if (isCurrent) setHash(result);
      await investigation.analyzed(file.id, "hash");
    };
    calculate().catch(reportStorageFailure);
    return () => {
      isCurrent = false;
    };
  }, [bytes, file.id]);

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto p-5 text-sm">
      <div>
        <h3 className="text-base font-semibold wrap-anywhere">{file.name}</h3>
        <p className="text-xs text-text-secondary">{formatSize(file.size)}</p>
      </div>
      <div>
        <p className="mb-1 text-text-secondary">SHA-256</p>
        <p className="flex items-center gap-3">
          <output className="min-w-0 flex-1 rounded-lg border border-border bg-[#26403b] p-3 font-mono text-sm leading-6 text-[#cbe3b5] wrap-anywhere select-text">
            {hash ?? "Calculando…"}
          </output>
          <Button
            disabled={hash === undefined}
            onClick={() => {
              if (hash === undefined) return;
              void saveFinding(file.id, { tool: "hash", label: "SHA-256", value: hash });
            }}
          >
            Salvar achado
          </Button>
        </p>
      </div>
      <label className="flex flex-col gap-1 text-text-secondary">
        Comparar com
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Cole aqui o hash de referência"
          value={reference}
          onChange={(event) => {
            setReference(event.target.value);
          }}
          className={`${inputStyle} font-mono`}
        />
      </label>
      <div role="status">
        {hash !== undefined && <Comparison hash={hash} reference={reference} />}
      </div>
    </div>
  );
}

export function HashCalculator({ windowId }: ApplicationProps) {
  const source = useWindowFile(windowId);
  if (source.status === "loading") return null;
  if (source.status === "missing")
    return <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>;
  if (source.status === "none") {
    return (
      <OpenFilePrompt art={CalculatorObject}>
        O hash muda se um único byte mudar. Clique com o botão direito em um arquivo e escolha
        “Abrir com Calculadora de hash”.
      </OpenFilePrompt>
    );
  }
  return <FileHash key={source.file.blobId} file={source.file} bytes={source.bytes} />;
}
