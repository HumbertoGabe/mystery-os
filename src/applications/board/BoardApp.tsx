import { useRef, useState } from "react";
import type { CaseDetails } from "../../case-engine/cases.ts";
import { cases, investigation, reports } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { isEditable, openMenuUnder } from "../../desktop/ContextMenu.tsx";
import { playEffect } from "../../desktop/sound/effects.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import {
  addCard,
  addLink,
  freeSpot,
  moveCard,
  removeCard,
  type Board,
  type Card,
  type PersonCard,
} from "../../services/board/board.ts";
import { arrange } from "../../services/board/geometry.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { Button } from "../../shared/components/controls.tsx";
import { NoCase } from "../NoCase.tsx";
import { Canvas, type Selection } from "./Canvas.tsx";
import { Inspector } from "./Inspector.tsx";
import { Timeline } from "./Timeline.tsx";
import { useBoard } from "./use-board.ts";

async function load() {
  const details = await cases.active();
  if (!details) return null;
  return {
    details,
    items: await investigation.list(details.id),
    // After a wrong report that told nothing, the player may go on.
    isReadOnly: details.status === "closed" && !(await reports.canReopen(details.id)),
  };
}

type Unplaced = Card extends infer T ? (T extends Card ? Omit<T, "x" | "y"> : never) : never;

const blankPerson = (id: string): Omit<PersonCard, "x" | "y"> => ({
  id,
  kind: "person",
  name: "",
  role: "",
  notes: "",
  mark: "none",
});

const pinNear = (board: Board, card: Unplaced, nearId: string | undefined): Board => {
  const near = board.cards.find(({ id }) => id === nearId) ?? board.cards.at(-1);
  return addCard(board, { ...card, ...freeSpot(board, { x: near?.x ?? 0, y: near?.y ?? 0 }) });
};

type WorkspaceProps = {
  windowId: string;
  details: CaseDetails;
  items: EvidenceItem[];
  isReadOnly: boolean;
};

function Workspace({ windowId, details, items, isReadOnly }: WorkspaceProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const { setDetails, showIn } = useDesktop.getState();
  const { board, change, undo, canUndo } = useBoard(details.id);
  const [showsTimeline, setShowsTimeline] = useState(false);
  const [arrangement, setArrangement] = useState(0);
  const removed = useRef(new Set<string>());
  if (!board) return null;

  const evidence = new Map(items.map((item) => [item.id, item]));
  const selection: Selection = { cardId: params?.cardId, linkId: params?.linkId };
  const select = ({ cardId, linkId }: Selection) => {
    setDetails(windowId, {
      params: { ...(cardId !== undefined && { cardId }), ...(linkId !== undefined && { linkId }) },
    });
  };
  const openEvidence = (evidenceId: string) => {
    showIn(applicationIds.evidence, { evidenceId });
  };
  const open = (card: Card) => {
    if (card.kind === "evidence") openEvidence(card.evidenceId);
  };
  const showAll = () => {
    select({});
    setArrangement(arrangement + 1);
  };
  const pin = (...cards: Unplaced[]) => {
    change((now) => cards.reduce((next, card) => pinNear(next, card, selection.cardId), now));
    playEffect("pin");
    const last = cards.at(-1);
    if (last && cards.length === 1) select({ cardId: last.id });
    else showAll();
  };
  const link = (from: string, to: string) => {
    const id = crypto.randomUUID();
    change((now) => addLink(now, { id, from, to }));
    playEffect("thread");
    select({ linkId: id });
  };
  const remove = (id: string) => {
    removed.current.add(id);
    select({});
    change((now) => removeCard(now, id));
  };

  const placedPeople = new Set(
    board.cards.flatMap((card) => (card.kind === "person" ? (card.personId ?? []) : [])),
  );
  const people = details.people
    .filter(({ id }) => !placedPeople.has(id))
    .map(({ id, name, description }) => ({
      ...blankPerson(crypto.randomUUID()),
      name,
      role: description,
      personId: id,
    }));
  const placedEvidence = new Set(
    board.cards.flatMap((card) => (card.kind === "evidence" ? card.evidenceId : [])),
  );
  const looseItems = items.filter(({ id }) => !placedEvidence.has(id));
  const pinEvidence = (list: EvidenceItem[]) => {
    pin(
      ...list.map(({ id }) => ({
        id: crypto.randomUUID(),
        kind: "evidence" as const,
        evidenceId: id,
      })),
    );
  };

  return (
    <div
      className="flex h-full flex-col"
      onKeyDown={(event) => {
        const isUndo = event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === "z";
        if (!isUndo || isEditable(event.target) || isReadOnly) return;
        event.preventDefault();
        undo();
      }}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-2.5">
        <div role="group" aria-label="Vista" className="mr-2 flex gap-1">
          <Button
            aria-pressed={!showsTimeline}
            onClick={() => {
              setShowsTimeline(false);
            }}
          >
            Mural
          </Button>
          <Button
            aria-pressed={showsTimeline}
            onClick={() => {
              setShowsTimeline(true);
            }}
          >
            Linha do tempo
          </Button>
        </div>
        {!isReadOnly && !showsTimeline && (
          <>
            <Button
              aria-haspopup="menu"
              onClick={({ currentTarget }) => {
                openMenuUnder(currentTarget, [
                  ...people.map((person) => ({
                    label: person.name,
                    onSelect: () => {
                      pin(person);
                    },
                  })),
                  ...(people.length > 1
                    ? [
                        {
                          label: "Todas as pessoas do caso",
                          onSelect: () => {
                            pin(...people);
                          },
                        },
                      ]
                    : []),
                  {
                    label: "Outra pessoa…",
                    onSelect: () => {
                      pin(blankPerson(crypto.randomUUID()));
                    },
                  },
                ]);
              }}
            >
              + Pessoa
            </Button>
            <Button
              aria-haspopup="menu"
              disabled={looseItems.length === 0}
              title={looseItems.length === 0 ? "Tudo que você salvou já está no quadro" : undefined}
              onClick={({ currentTarget }) => {
                openMenuUnder(currentTarget, [
                  ...looseItems.map((item) => ({
                    label: `${String(item.number)}. ${item.title}`,
                    onSelect: () => {
                      pinEvidence([item]);
                    },
                  })),
                  ...(looseItems.length > 1
                    ? [
                        {
                          label: "Todas as evidências",
                          onSelect: () => {
                            pinEvidence(looseItems);
                          },
                        },
                      ]
                    : []),
                ]);
              }}
            >
              + Evidência
            </Button>
            <Button
              onClick={() => {
                pin({ id: crypto.randomUUID(), kind: "note", text: "" });
              }}
            >
              + Anotação
            </Button>
            {board.cards.length > 1 && (
              <Button
                onClick={() => {
                  change(arrange);
                  showAll();
                }}
              >
                Organizar
              </Button>
            )}
          </>
        )}
        {isReadOnly ? (
          <p className="text-sm text-text-secondary">
            <strong className="text-text-primary">Caso encerrado.</strong> O quadro ficou guardado só
            para consulta.
          </p>
        ) : (
          <Button disabled={!canUndo} title="Ctrl+Z" className="ml-auto" onClick={undo}>
            Desfazer
          </Button>
        )}
      </div>
      {showsTimeline ? (
        <Timeline
          details={details}
          board={board}
          evidence={evidence}
          isReadOnly={isReadOnly}
          change={change}
          onOpenEvidence={openEvidence}
        />
      ) : (
        <div className="flex min-h-0 flex-1">
          <Canvas
            board={board}
            evidence={evidence}
            selection={selection}
            isReadOnly={isReadOnly}
            arrangement={arrangement}
            onSelect={select}
            onOpen={open}
            onMove={(id, x, y, tag) => {
              change((now) => moveCard(now, id, x, y), tag);
            }}
            onLink={link}
            onRemove={remove}
            isRemoved={(id) => removed.current.has(id)}
          >
            {board.cards.length === 0 && (
              <div className="paper absolute top-1/2 left-1/2 w-88 max-w-[90%] -translate-1/2 -rotate-1 rounded-sm p-5 text-center text-sm shadow-xl shadow-black/50">
                <p className="font-serif text-xl font-bold">
                  {isReadOnly ? "Quadro vazio" : "Quem conhece quem?"}
                </p>
                {!isReadOnly && (
                  <>
                    <p className="mt-1 mb-4 text-text-secondary">
                      Coloque as pessoas aqui e puxe um fio do alfinete de uma até a outra para
                      dizer qual é a relação.
                    </p>
                    <Button
                      tone="primary"
                      onClick={() => {
                        pin(...(people.length > 0 ? people : [blankPerson(crypto.randomUUID())]));
                      }}
                    >
                      {people.length > 0 ? "Colocar as pessoas do caso" : "Criar uma pessoa"}
                    </Button>
                  </>
                )}
              </div>
            )}
          </Canvas>
          <Inspector
            board={board}
            evidence={evidence}
            change={change}
            selection={selection}
            isReadOnly={isReadOnly}
            onSelect={select}
            onLink={link}
            onOpen={open}
            onRemove={remove}
          />
        </div>
      )}
    </div>
  );
}

export function BoardApp({ windowId }: ApplicationProps) {
  const data = useLive("board", load);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para montar o quadro.</NoCase>;
  return (
    <Workspace
      key={data.details.id}
      windowId={windowId}
      details={data.details}
      items={data.items}
      isReadOnly={data.isReadOnly}
    />
  );
}
