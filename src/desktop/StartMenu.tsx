import { useId, useRef, useState, type KeyboardEvent } from "react";
import { SearchIcon } from "../shared/components/icons.tsx";
import { CardIndexObject } from "../shared/components/objects.tsx";
import type { Application } from "./application.ts";
import { Badge } from "./Badge.tsx";
import type { Badges } from "./badges.ts";
import { arrangeDesk } from "./drawers.ts";
import { useDesktop } from "./store.ts";
import { findTools } from "./tool-finder.ts";
import { useDismiss } from "./use-dismiss.ts";

type StartMenuProps = {
  listed: Application[];
  badges: Badges;
  onClose: () => void;
  isTrigger: (target: Element) => boolean;
};

/** The button above or below, wherever the columns put it. */
function neighbour(buttons: HTMLButtonElement[], from: HTMLButtonElement, isDown: boolean) {
  const place = from.getBoundingClientRect();
  const ahead = buttons.flatMap((button) => {
    const { top, left } = button.getBoundingClientRect();
    const down = isDown ? top - place.top : place.top - top;
    return down > 1 ? [{ button, distance: down * 1000 + Math.abs(left - place.left) }] : [];
  });
  return ahead.sort((a, b) => a.distance - b.distance)[0]?.button;
}

/** Every tool, by place, and a search by what the player wants to do. */
export function StartMenu({ listed, badges, onClose, isTrigger }: StartMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [previousFocus] = useState(() => document.activeElement);
  const [query, setQuery] = useState("");
  const hintId = useId();
  useDismiss(ref, onClose, isTrigger);

  const text = query.trim();
  const results = text === "" ? [] : findTools(listed, text);
  const { core, drawers } = arrangeDesk(listed, []);
  const groups = [{ id: "core", title: "Na mesa", apps: core }, ...drawers];

  const close = () => {
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    onClose();
  };
  const launch = (application: Application) => {
    close();
    useDesktop.getState().open(application.id);
  };
  const searchCase = () => {
    close();
    useDesktop.getState().showIn("search", { text });
  };
  const items = () => [
    ...(ref.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []),
  ];

  const handleKeyDown = (event: KeyboardEvent) => {
    const buttons = items();
    const current = buttons.find((button) => button === document.activeElement);
    const index = current ? buttons.indexOf(current) : -1;
    const { key } = event;
    if (key === "Escape") close();
    else if (key === "ArrowDown") (current ? neighbour(buttons, current, true) : buttons[0])?.focus();
    else if (!current) {
      if (key !== "Enter" || text === "") return;
      buttons[0]?.click();
    } else if (key === "ArrowUp") (neighbour(buttons, current, false) ?? input.current)?.focus();
    else if (key === "ArrowRight") buttons[index + 1]?.focus();
    else if (key === "ArrowLeft") (buttons[index - 1] ?? input.current)?.focus();
    else if (key === "Home") buttons[0]?.focus();
    else if (key === "End") buttons.at(-1)?.focus();
    else {
      // Whoever types is searching, wherever the focus is. The key itself goes to the field.
      if ((key.length === 1 && key !== " ") || key === "Backspace") input.current?.focus();
      return;
    }
    event.preventDefault();
  };

  const item = (application: Application, showsPurpose: boolean) => {
    const { id, title, purpose, icon: Icon } = application;
    const badge = badges[id]?.isNews ? badges[id] : undefined;
    return (
      <button
        key={id}
        type="button"
        role="menuitem"
        aria-label={title}
        aria-description={badge ? `${purpose}. ${badge.description}` : purpose}
        title={showsPurpose ? undefined : purpose}
        onClick={() => {
          launch(application);
        }}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium hover:bg-elevated focus:bg-elevated ${
          showsPurpose ? "h-14" : "h-11"
        }`}
      >
        <Icon className="size-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{title}</span>
          {showsPurpose && (
            <span className="block truncate font-normal text-text-secondary">{purpose}</span>
          )}
        </span>
        {badge && <Badge badge={badge} />}
      </button>
    );
  };

  return (
    <div
      ref={ref}
      onKeyDown={handleKeyDown}
      onContextMenu={(event) => {
        event.stopPropagation();
        if (event.target !== input.current) event.preventDefault();
      }}
      className="menu flex max-h-full flex-col rounded-xl border-2 border-frame bg-surface shadow-2xl shadow-black/50"
    >
      <div className="relative m-3 mb-1 shrink-0">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-secondary" />
        <input
          ref={input}
          autoFocus
          type="search"
          aria-label="O que você quer fazer?"
          aria-describedby={hintId}
          placeholder="O que você quer fazer?"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          className="h-11 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-base text-text-primary"
        />
      </div>
      <p id={hintId} className="mx-4 mb-1 shrink-0 text-xs text-text-secondary">
        Escreva com as suas palavras, como “senha”, “arquivo apagado” ou “quando a foto foi tirada”.
      </p>
      <div role="menu" aria-label="Menu iniciar" className="min-h-0 overflow-auto p-2">
        {text === "" ? (
          groups.map(({ id, title, apps }) => (
            <div key={id} role="group" aria-label={title} className="mb-1.5">
              <p aria-hidden="true" className="px-2 pt-1 font-serif font-bold">
                {title}
              </p>
              <div role="presentation" className="grid grid-cols-4 gap-x-1">
                {apps.map((application) => item(application, false))}
              </div>
            </div>
          ))
        ) : (
          <>
            {results.length === 0 && (
              <p role="presentation" className="px-2 py-2 text-sm text-text-secondary">
                Nenhuma ferramenta faz isso com esse nome. Tente outra palavra.
              </p>
            )}
            {results.map((application) => item(application, true))}
            <button
              type="button"
              role="menuitem"
              onClick={searchCase}
              className="mt-1 flex h-12 w-full items-center gap-2.5 rounded-lg border-t border-border px-2 text-left text-sm font-medium hover:bg-elevated focus:bg-elevated"
            >
              <CardIndexObject className="size-8 shrink-0" />
              <span className="min-w-0 flex-1 truncate">Procurar “{text}” no caso</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
