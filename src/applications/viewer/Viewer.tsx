import { useState } from "react";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { PictureObject, SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { decodeText } from "../../shared/text.ts";
import { saveCrop } from "../investigation-actions.ts";
import { imageExtensions } from "./extensions.ts";
import { readRecording } from "../../services/forensics/recording.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { ImageView } from "./ImageView.tsx";
import { RecordingView } from "./RecordingView.tsx";
import { MarkdownView } from "../../shared/markdown/MarkdownView.tsx";
import { TableView } from "./TableView.tsx";

type RecordingFileProps = { windowId: string; file: VirtualFile; bytes: Uint8Array };

function RecordingFile({ windowId, file, bytes }: RecordingFileProps) {
  const minutes = useDesktop((state) => state.windows[windowId]?.params?.minutes) ?? "";
  // The bytes are read again whenever something in the case changes.
  const [recording] = useState(() => readRecording(bytes));
  if (!recording) {
    return <Message art={SpilledCupObject}>{errorMessages.recordingUnreadable}</Message>;
  }
  return (
    <RecordingView
      recording={recording}
      minutes={minutes}
      onMinutes={(next) => {
        useDesktop.getState().setDetails(windowId, { params: { fileId: file.id, minutes: next } });
      }}
      onCrop={(image, note) => void saveCrop(file.id, image, note)}
    />
  );
}

export function Viewer({ windowId }: ApplicationProps) {
  const source = useWindowFile(windowId);
  const { open } = useDesktop.getState();

  if (source.status === "loading") return null;
  if (source.status === "missing")
    return <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>;
  if (source.status === "none") {
    return (
      <Message art={PictureObject}>
        <p>Escolha um arquivo para ver: texto, Markdown, imagem, tabela CSV ou gravação de câmera.</p>
        <Button
          tone="primary"
          onClick={() => {
            open(applicationIds.explorer);
          }}
        >
          Abrir Explorador de arquivos
        </Button>
      </Message>
    );
  }

  const { file, bytes } = source;
  const extension = extensionOf(file.name);
  if (imageExtensions.includes(extension)) {
    return (
      <ImageView
        key={file.blobId}
        bytes={bytes}
        name={file.name}
        onCrop={(image) => void saveCrop(file.id, image)}
      />
    );
  }
  if (extension === "cam") {
    return <RecordingFile key={file.blobId} {...{ windowId, file, bytes }} />;
  }
  const text = decodeText(bytes);
  if (extension === "md") {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="paper mx-auto max-w-[80ch] rounded-sm shadow-lg shadow-black/30">
          <MarkdownView text={text} />
        </div>
      </div>
    );
  }
  if (extension === "csv" || extension === "tsv") return <TableView text={text} />;
  return (
    <div className="h-full overflow-auto p-4">
      <pre className="paper min-h-full rounded-sm p-5 font-mono text-[0.8125rem] leading-6 wrap-anywhere whitespace-pre-wrap shadow-lg shadow-black/30 select-text">
        {text}
      </pre>
    </div>
  );
}
