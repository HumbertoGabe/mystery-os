import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { decodeText } from "../../shared/text.ts";
import { saveCrop } from "../investigation-actions.ts";
import { ImageView } from "./ImageView.tsx";
import { MarkdownView } from "../../shared/markdown/MarkdownView.tsx";
import { TableView } from "./TableView.tsx";

export const imageExtensions = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];
export const viewerExtensions = [...imageExtensions, "md", "csv", "tsv", "log"];

export function Viewer({ windowId }: ApplicationProps) {
  const source = useWindowFile(windowId);
  const { open } = useDesktop.getState();

  if (source.status === "loading") return null;
  if (source.status === "missing") return <Message>{errorMessages.fileMissing}</Message>;
  if (source.status === "none") {
    return (
      <Message>
        <p>Escolha um arquivo para ver: texto, Markdown, imagem ou tabela CSV.</p>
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
  const text = decodeText(bytes);
  if (extension === "md") {
    return (
      <div className="h-full overflow-auto">
        <MarkdownView text={text} />
      </div>
    );
  }
  if (extension === "csv" || extension === "tsv") return <TableView text={text} />;
  return (
    <pre className="h-full overflow-auto p-4 text-sm leading-6 wrap-anywhere whitespace-pre-wrap select-text">
      {text}
    </pre>
  );
}
