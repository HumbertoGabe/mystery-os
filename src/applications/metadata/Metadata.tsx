import { useEffect, useState } from "react";
import { cases, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { typeOf } from "../../desktop/entries.tsx";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { readMetadata, type MetadataField } from "../../services/forensics/metadata.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { LabelObject, SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { formatDateTime, formatSize } from "../../shared/text.ts";
import { saveFinding } from "../investigation-actions.ts";
import { OpenFilePrompt } from "../OpenFilePrompt.tsx";

const fieldLabels: Partial<Record<string, string>> = {
  Make: "Fabricante",
  Model: "Modelo",
  Software: "Programa",
  ModifyDate: "Data da alteração",
  DateTimeOriginal: "Data original",
  CreateDate: "Data da digitalização",
  Artist: "Autor",
  Copyright: "Direitos autorais",
  ImageDescription: "Descrição",
  Orientation: "Orientação",
  ImageWidth: "Largura",
  ImageHeight: "Altura",
  ExifImageWidth: "Largura",
  ExifImageHeight: "Altura",
  latitude: "Latitude",
  longitude: "Longitude",
};

type Row = { label: string; technicalName?: string; value: string };

function Rows({ title, rows, fileId }: { title: string; rows: Row[]; fileId: string }) {
  return (
    <section aria-label={title} className="border-b border-border px-5 py-4 last:border-0">
      <h4 className="mb-2 font-serif text-base font-bold">{title}</h4>
      <ul className="flex flex-col">
        {rows.map(({ label, technicalName, value }) => (
          <li
            key={`${technicalName ?? ""}${label}`}
            className="flex items-center gap-3 border-t border-border/50 py-1.5 text-sm first:border-0"
          >
            <span className="w-44 shrink-0 text-text-secondary">
              {label}
              {technicalName !== undefined && technicalName !== label && (
                <span className="block font-mono text-xs opacity-75">{technicalName}</span>
              )}
            </span>
            <span className="min-w-0 flex-1 font-mono text-[0.8125rem] wrap-anywhere select-text">
              {value}
            </span>
            <Button
              aria-label={`Salvar achado: ${label}`}
              onClick={() => void saveFinding(fileId, { tool: "metadata", label, value })}
            >
              Salvar achado
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FileMetadata(props: { file: VirtualFile; bytes: Uint8Array; timeZone?: string }) {
  const { file, bytes, timeZone } = props;
  const [fields, setFields] = useState<MetadataField[]>();

  useEffect(() => {
    let isCurrent = true;
    void readMetadata(bytes).then((found) => {
      if (isCurrent) setFields(found);
    });
    return () => {
      isCurrent = false;
    };
  }, [bytes]);

  useEffect(() => {
    investigation.analyzed(file.id, "metadata").catch(reportStorageFailure);
  }, [file.id]);

  const hasMap = useLive("map", () => cases.active())?.features.includes("map") ?? false;
  const latitude = fields?.find(({ name }) => name === "latitude")?.value;
  const longitude = fields?.find(({ name }) => name === "longitude")?.value;
  const position =
    latitude !== undefined && longitude !== undefined ? `${latitude}, ${longitude}` : undefined;
  const { icon: Icon } = typeOf(file);
  const date = (iso: string) => formatDateTime(iso, timeZone);
  const zone = timeZone === undefined ? "" : ` (${timeZone})`;
  return (
    <div className="h-full overflow-auto p-4">
      <article aria-label="Etiqueta" className="paper rounded-sm shadow-lg shadow-black/30">
        <header className="flex items-center gap-4 border-b border-border px-5 py-4">
          <Icon className="size-14 shrink-0" />
          <h3 className="font-serif text-xl font-bold wrap-anywhere">{file.name}</h3>
        </header>
        <Rows
          title="Sistema de arquivos"
          fileId={file.id}
          rows={[
            { label: "Nome", value: file.name },
            { label: "Tamanho", value: formatSize(file.size) },
            { label: "Criado", value: `${date(file.createdAt)}${zone}` },
            { label: "Modificado", value: `${date(file.modifiedAt)}${zone}` },
            ...(file.accessedAt === undefined
              ? []
              : [{ label: "Acessado", value: `${date(file.accessedAt)}${zone}` }]),
          ]}
        />
        {fields && fields.length > 0 && (
          <Rows
            title="Dados embutidos no arquivo"
            fileId={file.id}
            rows={fields.map(({ name, value }) => ({
              label: fieldLabels[name] ?? name,
              technicalName: name,
              value,
            }))}
          />
        )}
        {position !== undefined && hasMap && (
          <div className="px-5 pb-4">
            <Button
              onClick={() => {
                useDesktop.getState().showIn(applicationIds.map, { at: position });
              }}
            >
              Ver no mapa
            </Button>
          </div>
        )}
        {fields?.length === 0 && (
          <p className="p-4 text-sm text-text-secondary">Nenhum dado embutido foi encontrado.</p>
        )}
      </article>
    </div>
  );
}

export function Metadata({ windowId }: ApplicationProps) {
  const source = useWindowFile(windowId);
  if (source.status === "loading") return null;
  if (source.status === "missing")
    return <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>;
  if (source.status === "none") {
    return (
      <OpenFilePrompt art={LabelObject}>
        Clique com o botão direito em um arquivo e escolha “Abrir com Metadados”.
      </OpenFilePrompt>
    );
  }
  const { file, bytes, timeZone } = source;
  return (
    <FileMetadata
      key={file.blobId}
      file={file}
      bytes={bytes}
      {...(timeZone !== undefined && { timeZone })}
    />
  );
}
