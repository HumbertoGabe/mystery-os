import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { newTerminal } from "../../case-engine/workspace.ts";
import { earn } from "../../desktop/minigames/earn.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";

type Line = { kind: "command" | "output" | "error"; text: string };

/** Per command. More would freeze the window, and the file has everything. */
const MAX_CHARS = 200_000;

function shorten(text: string): string {
  if (text.length <= MAX_CHARS) return text;
  return `${text.slice(0, MAX_CHARS)}\n… Saída cortada. Use > para salvar tudo em um arquivo.`;
}

const lineStyles: Record<Line["kind"], string> = {
  command: "text-text-secondary",
  output: "",
  error: "text-warning",
};

export function TerminalApp() {
  const [terminal] = useState(() => newTerminal(earn));
  const [folder, setFolder] = useState(terminal.cwd());
  const [lines, setLines] = useState<Line[]>([
    { kind: "output", text: "Digite help para ver os comandos. Tab completa nomes." },
  ]);
  const [text, setText] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  /** Counted from the newest. Zero is what the player is typing. */
  const [back, setBack] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [lines]);

  const run = async () => {
    const command = text;
    setText("");
    setBack(0);
    setIsBusy(true);
    const echo: Line = { kind: "command", text: `${folder} $ ${command}` };
    if (command.trim() !== "" && history.at(-1) !== command) setHistory([...history, command]);
    const { output, isError = false, clears = false } = await terminal.run(command);
    const answer: Line[] =
      output === "" ? [] : [{ kind: isError ? "error" : "output", text: shorten(output) }];
    setLines(clears ? [] : (old) => [...old, echo, ...answer]);
    setFolder(terminal.cwd());
  };

  const complete = async () => {
    const { line, options } = await terminal.complete(text);
    // The player may have typed more while the folder was being read.
    setText((now) => (now === text ? line : now));
    if (options.length > 0) {
      setLines((old) => [...old, { kind: "command", text: options.join("   ") }]);
    }
  };

  const recall = (steps: number) => {
    const next = Math.max(0, Math.min(history.length, back + steps));
    setBack(next);
    setText(next === 0 ? "" : (history.at(-next) ?? ""));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.shiftKey && text !== "") {
      event.preventDefault();
      complete().catch(reportStorageFailure);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      recall(1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      recall(-1);
    }
  };

  return (
    <div
      className="h-full overflow-auto p-4 font-mono text-[0.8125rem] leading-5"
      onClick={() => {
        // Clicking must not undo a selection that the player wants to copy.
        if (window.getSelection()?.isCollapsed !== false) input.current?.focus();
      }}
    >
      <div role="log" aria-label="Saída do Terminal">
        {lines.map(({ kind, text: content }, index) => (
          <pre
            key={index}
            className={`font-mono wrap-anywhere whitespace-pre-wrap select-text ${lineStyles[kind]}`}
          >
            {content}
          </pre>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (isBusy) return;
          run()
            .catch(reportStorageFailure)
            .finally(() => {
              setIsBusy(false);
            });
        }}
      >
        <label className="max-w-[60%] shrink-0 truncate text-accent" title={folder}>
          {folder} $
        </label>
        <input
          ref={input}
          autoFocus
          aria-label="Comando"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setBack(0);
          }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent outline-none select-text"
        />
      </form>
      <div ref={end} />
    </div>
  );
}
