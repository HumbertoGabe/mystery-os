import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type RefObject,
} from "react";
import type { IconProps } from "../shared/components/icons.tsx";
import { Badge } from "./Badge.tsx";
import { findByTyping } from "./typeahead.ts";
import type { AppBadge } from "./badges.ts";

/** Letters typed closer than this make one word. */
const TYPING_MS = 900;

export type MenuItem = {
  label: string;
  icon?: ComponentType<IconProps>;
  isDisabled?: boolean;
  badge?: AppBadge | undefined;
  onSelect: () => void;
};

type MenuProps = {
  label: string;
  items: MenuItem[];
  onClose: () => void;
  /** The button that toggles this menu, which handles its own clicks. */
  triggerRef?: RefObject<HTMLElement | null>;
  /** Two for a long menu. The order goes down each one. */
  columns?: 1 | 2;
};

export function Menu({ label, items, onClose, triggerRef, columns = 1 }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [previousFocus] = useState(() => document.activeElement);

  const enabledItems = () => [
    ...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
  ];

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, []);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || triggerRef?.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose, triggerRef]);

  const typed = useRef({ text: "", at: 0 });
  const focusByTyping = (letter: string) => {
    const now = performance.now();
    const text = now - typed.current.at < TYPING_MS ? typed.current.text + letter : letter;
    typed.current = { text, at: now };
    const buttons = enabledItems();
    buttons[findByTyping(buttons.map(({ textContent }) => textContent), text)]?.focus();
  };

  const closeAndReturnFocus = () => {
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    onClose();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const buttons = enabledItems();
    const index = buttons.findIndex((button) => button === document.activeElement);
    const perColumn = Math.ceil(items.length / columns);
    const targets: Partial<Record<string, number>> = {
      ArrowDown: (index + 1) % buttons.length,
      ArrowUp: (index - 1 + buttons.length) % buttons.length,
      ...(columns === 2 && {
        ArrowRight: Math.min(index + perColumn, buttons.length - 1),
        ArrowLeft: Math.max(index - perColumn, 0),
      }),
      Home: 0,
      End: buttons.length - 1,
    };
    const target = targets[event.key];
    if (target !== undefined) buttons[target]?.focus();
    else if (event.key === "Escape" || event.key === "Tab") closeAndReturnFocus();
    else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.altKey) {
      focusByTyping(event.key);
    } else return;
    event.preventDefault();
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      style={
        columns === 2
          ? { gridTemplateRows: `repeat(${String(Math.ceil(items.length / 2))}, auto)` }
          : undefined
      }
      className={`menu rounded-xl border-2 border-frame bg-surface p-2 shadow-2xl shadow-black/50 ${
        columns === 2 ? "grid grid-flow-col grid-cols-2 gap-x-2" : ""
      }`}
    >
      {items.map(({ label: itemLabel, icon: Icon, isDisabled = false, badge, onSelect }) => (
        <button
          key={itemLabel}
          type="button"
          role="menuitem"
          disabled={isDisabled}
          aria-description={badge?.description}
          onClick={() => {
            closeAndReturnFocus();
            onSelect();
          }}
          className={`flex w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-elevated focus:bg-elevated disabled:bg-transparent disabled:text-text-secondary/60 ${
            Icon ? "h-12 font-medium" : "h-8"
          }`}
        >
          {Icon && <Icon className="size-9 shrink-0" />}
          <span className="min-w-0 flex-1 truncate">{itemLabel}</span>
          {badge && <Badge badge={badge} />}
        </button>
      ))}
    </div>
  );
}
