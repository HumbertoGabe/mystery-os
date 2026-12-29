import { useEffect, useRef, useState } from "react";
import { boards } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import type { Board } from "../../services/board/board.ts";
import { observe } from "../../services/vfs/workspace.ts";

const MAX_PAST = 50;

type State = { board: Board | null; past: { board: Board; tag: string | undefined }[] };

/** Changes with the same tag in a row, such as the letters of a name, are undone together. */
export type ChangeBoard = (change: (board: Board) => Board, tag?: string) => void;

/** The board on the screen changes at once, and each change is saved after it. */
export function useBoard(caseId: string) {
  const [{ board, past }, setState] = useState<State>({ board: null, past: [] });
  const pending = useRef(0);

  useEffect(
    () =>
      observe(
        () => boards.read(caseId),
        (saved) => {
          // While something is being saved, the screen is ahead of the database.
          if (pending.current === 0) setState((state) => ({ ...state, board: saved }));
        },
        reportStorageFailure,
      ),
    [caseId],
  );

  const save = async (change: (board: Board) => Board) => {
    pending.current += 1;
    let saved: Board | null = null;
    try {
      saved = await boards.change(caseId, change);
    } catch (error) {
      reportStorageFailure(error);
    }
    pending.current -= 1;
    if (pending.current > 0) return;
    const current = saved ?? (await boards.read(caseId));
    setState((state) => (pending.current > 0 ? state : { ...state, board: current }));
  };

  const change: ChangeBoard = (next, tag) => {
    setState((state) => {
      if (!state.board) return state;
      const isSame = tag !== undefined && state.past.at(-1)?.tag === tag;
      return {
        board: next(state.board),
        past: isSame
          ? state.past
          : [...state.past.slice(1 - MAX_PAST), { board: state.board, tag }],
      };
    });
    save(next).catch(reportStorageFailure);
  };

  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setState((state) => ({ board: last.board, past: state.past.slice(0, -1) }));
    save(() => last.board).catch(reportStorageFailure);
  };

  return { board, change, undo, canUndo: past.length > 0 };
}
