import type { ReactNode } from "react";
import { applicationIds } from "../desktop/application.ts";
import { useDesktop } from "../desktop/store.ts";
import { Button, Message } from "../shared/components/controls.tsx";

/** For tools opened without a file. */
export function OpenFilePrompt({ children }: { children: ReactNode }) {
  const { open } = useDesktop.getState();
  return (
    <Message>
      <p className="max-w-sm">{children}</p>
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
