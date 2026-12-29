import { applicationIds } from "../desktop/application.ts";
import { useDesktop } from "../desktop/store.ts";
import { Button, Message } from "../shared/components/controls.tsx";
import { BriefcaseObject } from "../shared/components/objects.tsx";

export function NoCase({ children }: { children: string }) {
  return (
    <Message art={BriefcaseObject}>
      <p>{children}</p>
      <Button
        tone="primary"
        onClick={() => {
          useDesktop.getState().open(applicationIds.cases);
        }}
      >
        Abrir Central de casos
      </Button>
    </Message>
  );
}
