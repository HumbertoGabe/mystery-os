import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { findByTyping } from "./typeahead.ts";
import { useDismiss } from "./use-dismiss.ts";

/** Letters typed closer than this make one word. */
const TYPING_MS = 900;

export type MenuItem = {
  label: string;
  /** The tool that does it, when the label says what for. */
  tool?: string;
  isDisabled?: boolean;
  onSelect: () => void;
};

type MenuProps = {
  label: string;
  items: MenuItem[];
  onClose: () => void;
  /** The button that toggles this menu, which handles its own clicks. */
  triggerRef?: RefObject<HTMLElement | null>;
};

export function Menu({ label, items, onClose, triggerRef }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [previousFocus] = useState(() => document.activeElement);

  const enabledItems = () => [
    ...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
  ];

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, []);

  const isTrigger = useCallback(
    (target: Element) => triggerRef?.current?.contains(target) ?? false,
    [triggerRef],
  );
  useDismiss(ref, onClose, isTrigger);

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
    const targets: Partial<Record<string, number>> = {
      ArrowDown: (index + 1) % buttons.length,
      ArrowUp: (index - 1 + buttons.length) % buttons.length,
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
      className="menu rounded-xl border-2 border-frame bg-surface p-2 shadow-2xl shadow-black/50"
    >
      {items.map(({ label: itemLabel, tool, isDisabled = false, onSelect }) => (
        <button
          key={itemLabel}
          type="button"
          role="menuitem"
          disabled={isDisabled}
          onClick={() => {
            closeAndReturnFocus();
            onSelect();
          }}
          className="flex h-8 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-elevated focus:bg-elevated disabled:bg-transparent disabled:text-text-secondary/60"
        >
          <span className="min-w-0 flex-1 truncate">{itemLabel}</span>
          {tool !== undefined && (
            <span className="shrink-0 text-xs text-text-secondary">
              <span className="sr-only">Abrir com </span>
              {tool}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
