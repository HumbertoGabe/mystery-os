import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CloseIcon,
  HelpIcon,
  MaximizeIcon,
  MinimizeIcon,
  RestoreIcon,
} from "../shared/components/icons.tsx";
import { AppBoundary } from "./AppBoundary.tsx";
import type { Application } from "./application.ts";
import { openContextMenu } from "./ContextMenu.tsx";
import type { MenuItem } from "./Menu.tsx";
import { setPreferences, usePreferences } from "./preferences.ts";
import { useDesktop } from "./store.ts";
import { ToolCard } from "./ToolCard.tsx";
import { usePointerDrag } from "./use-pointer-drag.ts";
import { windowMenu } from "./window-menu.ts";
import { resizeBounds, TITLE_BAR_HEIGHT, type Edge, type WindowState } from "./window-manager.ts";

// Handles sit mostly outside the frame: its rounded corners would clip them.
const edgeClasses: Record<Edge, string> = {
  n: "inset-x-0 -top-1.5 h-2 cursor-ns-resize",
  s: "inset-x-0 -bottom-1.5 h-2 cursor-ns-resize",
  w: "inset-y-0 -left-1.5 w-2 cursor-ew-resize",
  e: "inset-y-0 -right-1.5 w-2 cursor-ew-resize",
  nw: "-top-1.5 -left-1.5 size-3 cursor-nwse-resize",
  ne: "-top-1.5 -right-1.5 size-3 cursor-nesw-resize",
  sw: "-bottom-1.5 -left-1.5 size-4 cursor-nesw-resize",
  se: "-right-1.5 -bottom-1.5 size-4 cursor-nwse-resize",
};
const edges = Object.keys(edgeClasses) as Edge[];

function ResizeHandle({ edge, window, application }: WindowProps & { edge: Edge }) {
  const drag = usePointerDrag(() => (delta) => {
    const { area, setBounds } = useDesktop.getState();
    setBounds(window.id, resizeBounds(window.bounds, edge, delta, application.minSize, area));
  });
  return <div {...drag} className={`absolute touch-none ${edgeClasses[edge]}`} />;
}

function TitleButton(props: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className="grid size-8 place-content-center rounded-lg text-text-secondary hover:bg-elevated hover:text-text-primary"
    >
      {props.children}
    </button>
  );
}

/** Text selected in a viewer can be copied with the mouse too. */
function selectionMenu(container: Element): MenuItem[] | null {
  const selected = getSelection();
  const text = selected?.toString() ?? "";
  if (text === "" || !container.contains(selected?.anchorNode ?? null)) return null;
  return [{ label: "Copiar texto", onSelect: () => void navigator.clipboard.writeText(text) }];
}

type WindowProps = { window: WindowState; application: Application };

export function Window({ window, application }: WindowProps) {
  const { id, title, bounds, mode, isMinimized } = window;
  const isFocused = useDesktop((state) => state.focusedId === id);
  const layer = useDesktop((state) => state.stack.indexOf(id));
  const { focus, minimize, toggleMaximize, close, move } = useDesktop.getState();
  const ref = useRef<HTMLElement>(null);
  const isMaximized = mode === "maximized";
  const { icon: Icon, component: Content, help, isTechnical = false } = application;
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isFirstTime = usePreferences(({ seenCards }) => !seenCards.includes(application.id));
  const showsHelp = isHelpOpen || isFirstTime;

  const setHelp = (isOpen: boolean) => {
    setIsHelpOpen(isOpen);
    const { seenCards } = usePreferences.getState();
    if (!isOpen && !seenCards.includes(application.id)) {
      setPreferences({ seenCards: [...seenCards, application.id] });
    }
  };

  useEffect(() => {
    const element = ref.current;
    if (!isFocused || !element || element.contains(document.activeElement)) return;
    element.focus({ preventScroll: true });
  }, [isFocused]);

  const titleDrag = usePointerDrag((event) => {
    if ((event.target as Element).closest("button")) return null;
    return (delta) => {
      move(id, { x: bounds.x + delta.x, y: bounds.y + delta.y });
    };
  });

  return (
    <section
      ref={ref}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      hidden={isMinimized}
      onPointerDownCapture={() => {
        focus(id);
      }}
      onFocusCapture={() => {
        focus(id);
      }}
      onContextMenu={(event) => {
        openContextMenu(event, selectionMenu(event.currentTarget) ?? windowMenu(window));
      }}
      style={{
        left: bounds.x,
        top: bounds.y,
        width: bounds.width,
        height: bounds.height,
        zIndex: layer,
      }}
      className="absolute outline-none"
    >
      <div
        className={`flex size-full flex-col overflow-clip bg-surface shadow-black/50 ${
          isMaximized ? "" : "rounded-2xl border-2"
        } ${isFocused ? "in-use border-frame shadow-2xl" : "border-border shadow-lg"} ${isTechnical ? "tech" : ""}`}
      >
        <header
          {...titleDrag}
          onDoubleClick={(event) => {
            if (!(event.target as Element).closest("button")) toggleMaximize(id);
          }}
          style={{ height: TITLE_BAR_HEIGHT }}
          className="flex shrink-0 touch-none items-center gap-2.5 border-b border-border bg-title pr-2 pl-3"
        >
          <Icon className="size-7 shrink-0" />
          <h2
            className={`min-w-0 flex-1 truncate ${isTechnical ? "font-mono text-sm font-semibold" : "font-serif text-lg"} ${isFocused ? "font-bold" : "text-text-secondary"}`}
          >
            {title}
          </h2>
          {help && (
            <TitleButton
              label="Como usar"
              onClick={() => {
                setHelp(!showsHelp);
              }}
            >
              <HelpIcon />
            </TitleButton>
          )}
          <TitleButton
            label="Minimizar"
            onClick={() => {
              minimize(id);
            }}
          >
            <MinimizeIcon />
          </TitleButton>
          <TitleButton
            label={isMaximized ? "Restaurar" : "Maximizar"}
            onClick={() => {
              toggleMaximize(id);
            }}
          >
            {isMaximized ? <RestoreIcon /> : <MaximizeIcon />}
          </TitleButton>
          <TitleButton
            label="Fechar"
            onClick={() => {
              close(id);
            }}
          >
            <CloseIcon />
          </TitleButton>
        </header>
        {help && showsHelp && (
          <ToolCard
            help={help}
            onClose={() => {
              setHelp(false);
            }}
          />
        )}
        <div className="min-h-0 flex-1 overflow-auto">
          <AppBoundary appId={application.id}>
            <Content windowId={id} />
          </AppBoundary>
        </div>
      </div>
      {!isMaximized &&
        edges.map((edge) => (
          <ResizeHandle key={edge} edge={edge} window={window} application={application} />
        ))}
    </section>
  );
}
