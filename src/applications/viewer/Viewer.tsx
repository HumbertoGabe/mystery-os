import { useState } from "react";
import type { ApplicationProps } from "../../desktop/application.ts";
import { transcripts } from "../../case-engine/workspace.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import { Message } from "../../shared/components/controls.tsx";
import { PictureObject, SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { decodeText } from "../../shared/text.ts";
import { saveCrop } from "../investigation-actions.ts";
import { Examination } from "../Examination.tsx";
import { AudioView } from "./AudioView.tsx";
import { audioExtensions, imageExtensions } from "./extensions.ts";
import { readRecording } from "../../services/forensics/recording.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { ImageView } from "./ImageView.tsx";
import { PdfView } from "./PdfView.tsx";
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

function AudioFile({ file, bytes }: { file: VirtualFile; bytes: Uint8Array }) {
  const transcript = useLive(`transcript:${file.id}`, () => transcripts.of(file));
  if (transcript === undefined) return null;
  return (
    <AudioView
      bytes={bytes}
      transcript={transcript}
      onCrop={(image, note) => void saveCrop(file.id, image, note)}
    />
  );
}

function Content({ windowId, file, bytes }: RecordingFileProps) {
  const extension = extensionOf(file.name);
  if (imageExtensions.includes(extension)) {
    return (
      <ImageView bytes={bytes} name={file.name} onCrop={(image) => void saveCrop(file.id, image)} />
    );
  }
  if (audioExtensions.includes(extension)) return <AudioFile file={file} bytes={bytes} />;
  if (extension === "cam") return <RecordingFile {...{ windowId, file, bytes }} />;
  if (extension === "pdf") {
    return <PdfView bytes={bytes} onCrop={(image, note) => void saveCrop(file.id, image, note)} />;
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

export function Viewer({ windowId }: ApplicationProps) {
  return (
    <Examination
      windowId={windowId}
      art={PictureObject}
      prompt="Escolha um arquivo para ver: texto, Markdown, imagem, PDF, áudio, tabela CSV ou gravação de câmera."
    >
      {({ file, bytes }) => <Content key={file.blobId} {...{ windowId, file, bytes }} />}
    </Examination>
  );
}
