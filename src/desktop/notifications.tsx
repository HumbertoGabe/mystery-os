import { useEffect, useState } from "react";
import { create } from "zustand";
import { CloseIcon } from "../shared/components/icons.tsx";

const VISIBLE_MS = 7000;

type Notification = { id: string; title: string; body: string };

const useNotifications = create<{ items: Notification[] }>()(() => ({ items: [] }));

export function notify(title: string, body: string): void {
  const item = { id: crypto.randomUUID(), title, body };
  useNotifications.setState(({ items }) => ({ items: [...items, item] }));
}

function dismiss(id: string): void {
  useNotifications.setState(({ items }) => ({ items: items.filter((item) => item.id !== id) }));
}

function Toast({ id, title, body }: Notification) {
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    if (isHeld) return;
    const timer = setTimeout(() => {
      dismiss(id);
    }, VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [id, isHeld]);

  const hold = () => {
    setIsHeld(true);
  };
  const release = () => {
    setIsHeld(false);
  };

  return (
    <li
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={hold}
      onBlur={release}
      className="pointer-events-auto flex w-80 gap-3 rounded-md border border-border bg-elevated py-3 pr-2 pl-4 shadow-xl shadow-black/40"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-text-secondary">{body}</p>
      </div>
      <button
        type="button"
        aria-label="Dispensar notificação"
        onClick={() => {
          dismiss(id);
        }}
        className="grid size-7 shrink-0 place-content-center rounded text-text-secondary hover:bg-border hover:text-text-primary"
      >
        <CloseIcon />
      </button>
    </li>
  );
}

export function Notifications() {
  const items = useNotifications((state) => state.items);
  return (
    <div role="status" className="pointer-events-none absolute right-4 bottom-4">
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <Toast key={item.id} {...item} />
        ))}
      </ul>
    </div>
  );
}
