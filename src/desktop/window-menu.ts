import type { MenuItem } from "./Menu.tsx";
import { useDesktop } from "./store.ts";
import type { WindowState } from "./window-manager.ts";

/** Ways of sharing the screen with another window. */
export function splitMenu({ id, mode }: WindowState): MenuItem[] {
  const { snap } = useDesktop.getState();
  return [
    {
      label: "Metade esquerda",
      isDisabled: mode === "left",
      onSelect: () => {
        snap(id, "left");
      },
    },
    {
      label: "Metade direita",
      isDisabled: mode === "right",
      onSelect: () => {
        snap(id, "right");
      },
    },
  ];
}

export function windowMenu(window: WindowState): MenuItem[] {
  const { id, mode, isMinimized } = window;
  const { focus, minimize, toggleMaximize, restore, close } = useDesktop.getState();
  const isSnapped = mode === "left" || mode === "right";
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
    ...splitMenu(window),
    ...(isSnapped
      ? [
          {
            label: "Voltar ao tamanho normal",
            onSelect: () => {
              restore(id);
              focus(id);
            },
          },
        ]
      : []),
    {
      label: "Fechar",
      onSelect: () => {
        close(id);
      },
    },
  ];
}
