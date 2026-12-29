import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useLeaving } from "./leave.ts";
import { CloseIcon } from "../shared/components/icons.tsx";

const VISIBLE_MS = 7000;

type Notification = {
  id: string;
  title: string;
  body: string;
  /** Looks like the stamp of the chain of custody. */
  isStamp?: boolean;
  /** Opens what it is about. */
  onOpen?: () => void;
};

const useNotifications = create<{ items: Notification[] }>()(() => ({ items: [] }));

export function notify(
  title: string,
  body: string,
  options: Pick<Notification, "isStamp" | "onOpen"> = {},
): void {
  const item = { id: crypto.randomUUID(), title, body, ...options };
  useNotifications.setState(({ items }) => ({ items: [...items, item] }));
}

export const useHasStamp = () =>
  useNotifications(({ items }) => items.some(({ isStamp }) => isStamp));

function dismiss(id: string): void {
  useNotifications.setState(({ items }) => ({ items: items.filter((item) => item.id !== id) }));
}

function Toast({ id, title, body, isStamp = false, onOpen }: Notification) {
  const [isHeld, setIsHeld] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  useLeaving(
    ref,
    "toast-out",
    () => !useNotifications.getState().items.some((item) => item.id === id),
  );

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
      ref={ref}
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={hold}
      onBlur={release}
      className={`paper pointer-events-auto relative flex w-80 gap-3 rounded-sm shadow-xl shadow-black/50 ${
        onOpen ? "hover:brightness-105" : ""
      } ${
        isStamp
          ? "stamped my-2 -rotate-2 p-5 text-center before:pointer-events-none before:absolute before:inset-2 before:rounded-sm before:border-2 before:border-stamp/75"
          : "toast border-l-6 border-l-stamp py-3 pr-2 pl-4"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className={isStamp ? "font-serif text-xl font-bold text-danger" : "font-semibold"}>
          {title}
        </p>
        {isStamp && (
          <p className="font-serif font-bold text-danger">registrada na cadeia de custódia</p>
        )}
        <p className="mt-0.5 text-sm wrap-anywhere text-text-secondary">{body}</p>
        {onOpen && (
          <button
            type="button"
            onClick={() => {
              dismiss(id);
              onOpen();
            }}
            // The whole notification can be clicked, except the button that dismisses it.
            className="mt-1 text-sm font-semibold text-accent underline-offset-2 before:absolute before:inset-0 before:content-[''] hover:underline"
          >
            Abrir
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Dispensar notificação"
        onClick={() => {
          dismiss(id);
        }}
        className={`grid size-7 shrink-0 place-content-center rounded-lg text-text-secondary hover:bg-elevated hover:text-text-primary ${isStamp ? "absolute top-3 right-3" : "relative"}`}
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
