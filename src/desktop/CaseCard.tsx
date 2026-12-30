import { useState } from "react";
import type { CaseDetails } from "../case-engine/cases.ts";
import {
  nextSteps,
  type NextStep,
  type Objective,
  type ObjectivesNow,
} from "../case-engine/objectives.ts";
import { cases, objectives } from "../case-engine/workspace.ts";
import { formatInvestigationTime } from "../services/clock/investigation-clock.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { Button, NewMark } from "../shared/components/controls.tsx";
import { SeenIcon } from "../shared/components/icons.tsx";
import { applicationIds } from "./application.ts";
import type { Badges } from "./badges.ts";
import { openEntry } from "./entries.tsx";
import { setPreferences, usePreferences } from "./preferences.ts";
import { reportStorageFailure } from "./report-error.ts";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

const states: Record<Objective["state"], string> = {
  open: "Sem resposta",
  unproven: "Falta prova",
  answered: "Respondido",
  confirmed: "Conferido",
};

/** A box to fill in: empty, half and ticked. The words beside it say the same. */
function Mark({ state }: { state: Objective["state"] }) {
  const isDone = state === "answered" || state === "confirmed";
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 grid size-4.5 shrink-0 place-content-center rounded-sm border-2 border-current ${
        isDone ? "bg-accent text-on-accent" : ""
      }`}
    >
      {isDone && <SeenIcon className="size-4" />}
      {state === "unproven" && <span className="h-0.5 w-2 bg-current" />}
    </span>
  );
}

const show = (appId: string, params: Record<string, string>) => {
  useDesktop.getState().showIn(appId, params);
};
const openApp = (appId: string) => {
  useDesktop.getState().open(appId);
};

const rowStyle = "flex w-full items-start gap-2.5 rounded-md px-1.5 py-1 text-left hover:bg-elevated";

function Questions({ questions }: { questions: Objective[] }) {
  return (
    <section aria-label="O que descobrir">
      <h3 className="font-serif text-base font-bold">O que descobrir</h3>
      <ul className="-mx-1.5 mt-1 flex flex-col gap-0.5">
        {questions.map(({ id, number, text, state, isNew }) => (
          <li key={id}>
            <button
              type="button"
              title={text}
              onClick={() => {
                show(applicationIds.report, { question: id });
              }}
              className={rowStyle}
            >
              <Mark state={state} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-3 leading-5 wrap-anywhere">
                  {number}. {text}
                </span>
                <span className="text-xs text-text-secondary">{states[state]}</span>
              </span>
              {isNew && <NewMark>Novo</NewMark>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const firstSteps = [
  { key: "briefing", label: "Leia o resumo do caso", appId: applicationIds.cases },
  { key: "open", label: "Abra um dispositivo e veja um arquivo", appId: applicationIds.devices },
  {
    key: "collect",
    label: "Salve uma evidência: botão direito no arquivo",
    appId: applicationIds.devices,
  },
  { key: "answer", label: "Responda a um quesito no laudo", appId: applicationIds.report },
] as const;

function FirstSteps({ steps }: Pick<ObjectivesNow, "steps">) {
  return (
    <section aria-label="Primeiros passos">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-serif text-base font-bold">Primeiros passos</h3>
        <button
          type="button"
          onClick={() => {
            setPreferences({ showsFirstSteps: false });
          }}
          className="rounded text-xs text-text-secondary underline hover:text-text-primary"
        >
          Não mostrar
        </button>
      </div>
      <ol className="-mx-1.5 mt-1 flex flex-col">
        {firstSteps.map(({ key, label, appId }) => (
          <li key={key}>
            <button
              type="button"
              aria-description={steps[key] ? "Feito" : "A fazer"}
              onClick={() => {
                openApp(appId);
              }}
              className={rowStyle}
            >
              <Mark state={steps[key] ? "answered" : "open"} />
              <span className={steps[key] ? "text-text-secondary line-through" : ""}>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Words and a way there. They repeat what the screen already shows, never what the case hides. */
function describeStep(step: NextStep): { text: string; action: string; go: () => void } {
  switch (step.kind) {
    case "briefing":
      return {
        text: "Leia o resumo até o fim. Ele diz o que aconteceu e quem é quem.",
        action: "Abrir o resumo",
        go: () => {
          openApp(applicationIds.cases);
        },
      };
    case "news": {
      const title =
        useDesktop.getState().applications.find(({ id }) => id === step.appId)?.title ?? "";
      return {
        text: `Há algo que você ainda não viu em ${title}.`,
        action: `Abrir ${title}`,
        go: () => {
          openApp(step.appId);
        },
      };
    }
    case "prove":
      return {
        text: `O quesito ${String(step.number)} tem resposta, mas nenhuma prova. Anexe uma evidência a ele.`,
        action: "Ir ao quesito",
        go: () => {
          show(applicationIds.report, { question: step.questionId });
        },
      };
    case "collect":
      return {
        text: "Você ainda não salvou evidências. Quando algo ajudar a responder, clique nele com o botão direito e salve.",
        action: "Abrir Dispositivos",
        go: () => {
          openApp(applicationIds.devices);
        },
      };
    case "look":
      return {
        text: `Ainda há o que abrir em ${step.name}. Nem tudo lá importa.`,
        action: "Abrir o dispositivo",
        go: () => {
          show(applicationIds.devices, { device: step.deviceId });
        },
      };
    case "think":
      return {
        text: `O quesito ${String(step.number)} está sem resposta. Releia a pergunta: talvez você já saiba.`,
        action: "Ir ao quesito",
        go: () => {
          show(applicationIds.report, { question: step.questionId });
        },
      };
    case "deliver":
      return {
        text: "Todos os quesitos têm resposta e prova. Se você confia nelas, entregue o laudo.",
        action: "Abrir o laudo",
        go: () => {
          openApp(applicationIds.report);
        },
      };
  }
}

function WhatNow({ steps }: { steps: NextStep[] }) {
  /** Null until asked. */
  const [index, setIndex] = useState<number | null>(null);
  const step = index === null ? undefined : steps[index % steps.length];
  if (!step) {
    return (
      <Button
        tone="primary"
        className="w-full"
        onClick={() => {
          if (steps.length === 0) openApp(applicationIds.hints);
          else setIndex(0);
        }}
      >
        O que faço agora?
      </Button>
    );
  }
  const { text, action, go } = describeStep(step);
  return (
    <div aria-live="polite">
      <p className="mb-2 leading-5 wrap-anywhere">{text}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          tone="primary"
          onClick={() => {
            setIndex(null);
            go();
          }}
        >
          {action}
        </Button>
        <Button
          onClick={() => {
            const next = (index ?? 0) + 1;
            if (next < steps.length) setIndex(next);
            else {
              setIndex(null);
              openApp(applicationIds.hints);
            }
          }}
        >
          {(index ?? 0) + 1 < steps.length ? "Outra ideia" : "Pedir uma dica"}
        </Button>
      </div>
    </div>
  );
}

/** What is the player's own comes first. The unread talks of the devices are many, and wait. */
const newsOrder = [
  applicationIds.mail,
  applicationIds.report,
  applicationIds.devices,
  applicationIds.requests,
  applicationIds.interviews,
  applicationIds.sheets,
  applicationIds.archive,
  applicationIds.messages,
];

async function openLast(id: string): Promise<void> {
  const file = await vfs.get(id);
  if (file.ok) openEntry(file.value);
}

function Investigation({ now, badges }: { now: ObjectivesNow; badges: Badges }) {
  const showsFirstSteps = usePreferences((state) => state.showsFirstSteps);
  const isRealistic = usePreferences((state) => state.difficulty === "realistic");
  const { questions, steps, lastFile } = now;
  const newsAppId = newsOrder.find((id) => badges[id]?.isNews);
  const isBeginning = showsFirstSteps && !Object.values(steps).every(Boolean);
  return (
    <>
      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-auto border-t border-border pt-3 text-left">
        {isBeginning && <FirstSteps steps={steps} />}
        <Questions questions={questions} />
        {lastFile && (
          <button
            type="button"
            onClick={() => {
              openLast(lastFile.id).catch(reportStorageFailure);
            }}
            className="-mx-1.5 rounded-md px-1.5 py-1 text-left hover:bg-elevated"
          >
            <span className="block text-xs text-text-secondary">Último arquivo novo que você viu</span>
            <span className="block truncate font-semibold">{lastFile.name}</span>
          </button>
        )}
      </div>
      {!isRealistic && (
        <div className="mt-3 border-t border-border pt-3 text-left">
          <WhatNow steps={nextSteps(now, newsAppId)} />
        </div>
      )}
    </>
  );
}

async function load(): Promise<{ active: CaseDetails; now: ObjectivesNow | null } | null> {
  const active = await cases.active();
  return active && { active, now: await objectives.get(active.id) };
}

/** Pinned to the wall: which case is open, what it asks and what is still missing. */
export function CaseCard({ badges }: { badges: Badges }) {
  const data = useLive("case-card", load);
  if (!data) return null;
  const { active, now } = data;
  return (
    <section
      aria-label="Caso aberto"
      className={`paper absolute top-6 right-7 flex max-h-[calc(100%-3rem)] flex-col rounded-sm px-4 pt-7 pb-4 text-sm shadow-xl shadow-black/40 ${
        now ? "w-76 rotate-[0.6deg]" : "w-48 rotate-2"
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute top-2 left-1/2 size-4 -translate-x-1/2 rounded-full bg-stamp shadow-sm shadow-black/50"
      />
      <header className="text-center">
        <h2 className="font-serif text-lg leading-6 font-bold wrap-anywhere">{active.title}</h2>
        <p className="mt-1 text-text-secondary">
          {active.status === "closed" ? "Caso encerrado" : "Tempo de investigação"}{" "}
          <span className="font-mono font-semibold text-text-primary">
            {formatInvestigationTime(active.investigationMs)}
          </span>
        </p>
      </header>
      {now && <Investigation key={active.id} now={now} badges={badges} />}
    </section>
  );
}
