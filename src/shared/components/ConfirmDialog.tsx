import { Button } from "./controls.tsx";

type ConfirmDialogProps = {
  label: string;
  text: string;
  detail: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
};

/** Covers only the window that asks, which must be positioned. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { label, text, detail, action, onConfirm, onClose } = props;
  return (
    <div
      role="alertdialog"
      aria-label={label}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-0 z-10 grid place-content-center bg-background/70"
    >
      <div className="w-80 rounded-md border border-border bg-elevated p-4 text-sm shadow-xl">
        <p>{text}</p>
        <p className="mt-1 text-text-secondary">{detail}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button autoFocus onClick={onClose}>
            Cancelar
          </Button>
          <Button
            tone="danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {action}
          </Button>
        </div>
      </div>
    </div>
  );
}
