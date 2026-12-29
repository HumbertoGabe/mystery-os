import type { ComponentType, ReactNode } from "react";
import { applicationIds } from "../desktop/application.ts";
import { useDesktop } from "../desktop/store.ts";
import { Button, Message } from "../shared/components/controls.tsx";
import type { IconProps } from "../shared/components/icons.tsx";

/** For tools opened without a file. */
export function OpenFilePrompt(props: { art: ComponentType<IconProps>; children: ReactNode }) {
  const { art, children } = props;
  const { open } = useDesktop.getState();
  return (
    <Message art={art}>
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
