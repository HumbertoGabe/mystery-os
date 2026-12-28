import type { MenuItem } from "./Menu.tsx";
import { useDesktop } from "./store.ts";
import type { WindowState } from "./window-manager.ts";

export function windowMenu({ id, mode, isMinimized }: WindowState): MenuItem[] {
  const { focus, minimize, toggleMaximize, close } = useDesktop.getState();
  return [
    isMinimized
      ? {
          label: "Mostrar",
          onSelect: () => {
            focus(id);
          },
        }
      : {
          label: "Minimizar",
          onSelect: () => {
            minimize(id);
          },
        },
    {
      label: mode === "maximized" ? "Restaurar" : "Maximizar",
      onSelect: () => {
        toggleMaximize(id);
        focus(id);
      },
    },
    {
      label: "Fechar",
      onSelect: () => {
        close(id);
      },
    },
  ];
}
