import { useEffect, useRef, useState, type ComponentType } from "react";
import { Button } from "../../shared/components/controls.tsx";
import { playWin } from "../chime.ts";
import { usePreferences } from "../preferences.ts";
import { useMiniGame, type GameId } from "./earn.ts";
import type { GameProps } from "./game.ts";
import { LockGame } from "./LockGame.tsx";
import { RingsGame } from "./RingsGame.tsx";
import { WavesGame } from "./WavesGame.tsx";
import { WiresGame } from "./WiresGame.tsx";

/** The result stays in sight for a moment. */
const WIN_MS = 1000;
const SKIP_AFTER_MS = 25_000;

type Game = { title: string; goal: string; won: string; play: ComponentType<GameProps> };

const games: Record<GameId, Game> = {
  wires: {
    title: "Ligue o cabo",
    goal: "Clique nas peças para girar. Leve a luz do pacote até a pasta.",
    won: "Conectado!",
    play: WiresGame,
  },
  lock: {
    title: "Abra a trava",
    goal: "Trave o ponteiro dentro da faixa clara, três vezes. Errar fecha um pino.",
    won: "Aberto!",
    play: LockGame,
  },
  wave: {
    title: "Sintonize o sinal",
    goal: "Mexa nos controles até a sua onda cobrir a tracejada.",
    won: "Sinal limpo!",
    play: WavesGame,
  },
  rings: {
    title: "Alinhe os discos",
    goal: "Gire até as linhas se encontrarem. Cada disco leva junto o de fora dele.",
    won: "Decifrado!",
    play: RingsGame,
  },
};

function Playing({ game, finish }: { game: GameId; finish: (isWon: boolean) => void }) {
  const { title, goal, won, play: Play } = games[game];
  const dialog = useRef<HTMLDialogElement>(null);
  const [isWon, setIsWon] = useState(false);
  const [canSkip, setCanSkip] = useState(false);

  useEffect(() => {
    if (dialog.current?.open === false) dialog.current.showModal();
    const timer = setTimeout(() => {
      setCanSkip(true);
    }, SKIP_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!isWon) return;
    if (usePreferences.getState().hasSound) playWin();
    const timer = setTimeout(() => {
      finish(true);
    }, WIN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isWon, finish]);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        finish(isWon);
      }}
      // The shortcuts of the desktop would act on the windows behind.
      onKeyDown={(event) => {
        event.stopPropagation();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      className="mini-game m-auto w-136 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border-2 border-frame bg-surface text-sm text-text-primary shadow-2xl shadow-black/70 select-none backdrop:bg-black/55"
    >
      <header className="border-b border-border bg-title px-5 py-3">
        <h2 className="font-serif text-xl font-bold">{title}</h2>
        <p className="text-text-secondary">{goal}</p>
      </header>
      <div className="tech relative bg-background p-4">
        <Play
          isWon={isWon}
          onWin={() => {
            setIsWon(true);
          }}
        />
        <div
          role="status"
          className="pointer-events-none absolute inset-0 grid place-content-center"
        >
          {isWon && (
            <p className="stamped -rotate-3 rounded-md border-3 border-success bg-background/90 px-6 py-2 font-serif text-3xl font-bold text-success">
              {won}
            </p>
          )}
        </div>
      </div>
      <footer className="flex min-h-13 items-center justify-end gap-2 border-t border-border px-4 py-2">
        {canSkip && !isWon && (
          <Button
            onClick={() => {
              finish(true);
            }}
          >
            Pular este
          </Button>
        )}
        <Button
          disabled={isWon}
          onClick={() => {
            finish(false);
          }}
        >
          Agora não
        </Button>
      </footer>
    </dialog>
  );
}

export function MiniGameDialog() {
  const request = useMiniGame((state) => state.request);
  return request && <Playing key={request.id} game={request.game} finish={request.finish} />;
}
