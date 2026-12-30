import type { MouseEvent } from "react";
import { create } from "zustand";
import { Menu, type MenuItem } from "./Menu.tsx";
import { usePreferences } from "./preferences.ts";
import { useDesktop } from "./store.ts";

// Sizes in rem, as in Menu.tsx.
const WIDTH = 19;
/** With the name of a tool beside each label. */
const WIDE = 25;
const ITEM_HEIGHT = 2;
const PADDING = 1.25;

type OpenMenu = { id: string; x: number; y: number; items: MenuItem[] };

const useContextMenu = create<{ menu: OpenMenu | null }>()(() => ({ menu: null }));

function close(): void {
  useContextMenu.setState({ menu: null });
}

/** Editable text keeps the browser menu, which has copy, paste and spelling. */
export function isEditable(target: EventTarget): boolean {
  return target instanceof Element && target.closest("input, textarea, [contenteditable]") !== null;
}

export function openContextMenu(event: MouseEvent, items: MenuItem[]): void {
  event.stopPropagation();
  if (isEditable(event.target)) return;
  event.preventDefault();
  const menu = { id: crypto.randomUUID(), x: event.clientX, y: event.clientY, items };
  useContextMenu.setState({ menu });
}

/** Under a button, whether the mouse or the keyboard pressed it. */
export function openMenuUnder(button: Element, items: MenuItem[]): void {
  const { left, bottom } = button.getBoundingClientRect();
  const menu = { id: crypto.randomUUID(), x: left, y: bottom + 4, items };
  useContextMenu.setState({ menu });
}

export function ContextMenu() {
  const menu = useContextMenu((state) => state.menu);
  const area = useDesktop((state) => state.area);
  const scale = usePreferences((state) => state.scale) / 100;
  if (!menu) return null;
  const rem = 16 * scale;
  const width = (menu.items.some(({ tool }) => tool !== undefined) ? WIDE : WIDTH) * rem;
  const height = (menu.items.length * ITEM_HEIGHT + PADDING) * rem;
  return (
    <div
      className="absolute"
      style={{
        width,
        left: Math.max(0, Math.min(menu.x, area.width - width)),
        top: Math.max(0, Math.min(menu.y, area.height - height)),
      }}
    >
      <Menu key={menu.id} label="Menu de contexto" items={menu.items} onClose={close} />
    </div>
  );
}
