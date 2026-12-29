import { useEffect, useState } from "react";
import { investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { sha256 } from "../../services/crypto/hash.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, inputStyle } from "../../shared/components/controls.tsx";
import { CalculatorObject } from "../../shared/components/objects.tsx";
import { saveFinding } from "../investigation-actions.ts";
import { Examination } from "../Examination.tsx";

const SHA256 = /^[0-9a-f]{64}$/;

type ComparisonProps = { fileId: string; hash: string; reference: string };

function Comparison({ fileId, hash, reference }: ComparisonProps) {
  const wanted = reference.replace(/\s/g, "").toLowerCase();
  if (wanted === "") return null;
  if (!SHA256.test(wanted)) {
    return <p className="text-warning">Um SHA-256 tem 64 caracteres, de 0 a 9 e de A a F.</p>;
  }
  const isSame = wanted === hash;
  const result = isSame ? "Igual. O conteúdo é o mesmo." : "Diferente. O conteúdo não é o mesmo.";
  return (
    <div className="flex items-center gap-3">
      <p className={`flex-1 font-medium ${isSame ? "text-success" : "text-danger"}`}>{result}</p>
      <Button
        aria-label="Salvar achado: comparação"
        onClick={() =>
          void saveFinding(fileId, {
            tool: "hash",
            label: `Comparado com ${wanted}`,
            value: result,
          })
        }
      >
        Salvar achado
      </Button>
    </div>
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
        {hash !== undefined && <Comparison fileId={file.id} hash={hash} reference={reference} />}
      </div>
    </div>
  );
}

export function HashCalculator({ windowId }: ApplicationProps) {
  return (
    <Examination
      windowId={windowId}
      art={CalculatorObject}
      prompt="Escolha o arquivo. O hash muda se um único byte mudar."
    >
      {({ file, bytes }) => <FileHash key={file.blobId} file={file} bytes={bytes} />}
    </Examination>
  );
}
