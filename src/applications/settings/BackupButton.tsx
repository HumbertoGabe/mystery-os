import { useState } from "react";
import { useLive } from "../../desktop/use-live.ts";
import { database } from "../../services/vfs/workspace.ts";
import { Button } from "../../shared/components/controls.tsx";
import { formatSize } from "../../shared/text.ts";
import { installedSize } from "../../storage/backup.ts";
import { exportBackup } from "./backup-actions.ts";

/** Asks whether the cases go too, since they may be large. */
export function BackupButton() {
  const [hasCases, setHasCases] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const size = useLive("installed-size", () => installedSize(database)) ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button
        tone="primary"
        disabled={isBusy}
        onClick={() => {
          setIsBusy(true);
          void exportBackup(hasCases && size > 0).finally(() => {
            setIsBusy(false);
          });
        }}
      >
        {isBusy ? "Preparando…" : "Fazer backup"}
      </Button>
      {size > 0 && (
        <label className="flex items-center gap-2 text-text-secondary">
          <input
            type="checkbox"
            checked={hasCases}
            onChange={(event) => {
              setHasCases(event.target.checked);
            }}
            className="accent-accent"
          />
          Incluir os casos instalados ({formatSize(size)})
        </label>
      )}
    </div>
  );
}
