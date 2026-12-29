import type { ReactNode } from "react";
import { Button } from "./controls.tsx";

type ConfirmDialogProps = {
  label: string;
  text: string;
  detail: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
  /** Another way out, above the buttons. */
  children?: ReactNode;
  cancel?: string;
};

/** Covers only the window that asks, which must be positioned. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { label, text, detail, action, onConfirm, onClose, children, cancel = "Cancelar" } = props;
  return (
    <div
      role="alertdialog"
      aria-label={label}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
      className="dialog-in absolute inset-0 z-10 flex items-center justify-center rounded-b-2xl bg-black/50 p-3"
    >
      <div className="paper w-100 max-w-full rounded-sm p-5 text-sm shadow-2xl shadow-black/60">
        <p className="font-serif text-lg leading-6 font-bold">{text}</p>
        <p className="mt-1 text-text-secondary">{detail}</p>
        {children !== undefined && <div className="mt-3">{children}</div>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button autoFocus onClick={onClose}>
            {cancel}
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
