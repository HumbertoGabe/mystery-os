import type { MouseEvent } from "react";
import { create } from "zustand";
import { Menu, type MenuItem } from "./Menu.tsx";
import { useDesktop } from "./store.ts";

const WIDTH = 288;
const ITEM_HEIGHT = 32;
const FRAME = 10;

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

export function ContextMenu() {
  const menu = useContextMenu((state) => state.menu);
  const area = useDesktop((state) => state.area);
  if (!menu) return null;
  const height = menu.items.length * ITEM_HEIGHT + FRAME;
  return (
    <div
      className="absolute"
      style={{
        width: WIDTH,
        left: Math.max(0, Math.min(menu.x, area.width - WIDTH)),
        top: Math.max(0, Math.min(menu.y, area.height - height)),
      }}
    >
      <Menu key={menu.id} label="Menu de contexto" items={menu.items} onClose={close} />
    </div>
  );
}
