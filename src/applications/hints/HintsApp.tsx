import { useState } from "react";
import {
  suggestQuestion,
  type GuidedQuestion,
  type UnopenedPlace,
} from "../../case-engine/guidance.ts";
import { cases, guidance } from "../../case-engine/workspace.ts";
import { applicationIds } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button } from "../../shared/components/controls.tsx";
import { LanternObject } from "../../shared/components/objects.tsx";
import { NoCase } from "../NoCase.tsx";
import { HintBox } from "./HintBox.tsx";
import { useAsking } from "./use-asking.tsx";

const sectionTitle = "font-serif text-lg font-bold";

/** About the tools and never about the open case, so they can be read without asking. */
const ideas = [
  "Mostre os itens ocultos no Explorador de arquivos.",
  "Procure na Busca um nome, um número ou um lugar que apareceu em mais de um arquivo.",
  "Veja os metadados de uma foto: a data e o lugar podem desmentir alguém.",
  "Abra no Visualizador hexadecimal um arquivo que não abre. O nome dele pode mentir.",
  "Tente no Cofre os nomes, datas e apelidos ligados ao dono do aparelho.",
  "Ponha no Quadro duas evidências que não combinam e ligue uma à outra.",
];

const plural = (count: number, one: string, many: string) =>
  count === 0 ? [] : [`${String(count)} ${count === 1 ? one : many}`];

function describePlace({ files, mails, chats }: UnopenedPlace): string {
  const parts = [
    ...plural(files, "arquivo", "arquivos"),
    ...plural(mails, "e-mail", "e-mails"),
    ...plural(chats, "conversa", "conversas"),
  ];
  return new Intl.ListFormat("pt-BR").format(parts);
}

function Question(props: {
  number: number;
  question: GuidedQuestion;
  isOpen: boolean;
  onToggle: (isOpen: boolean) => void;
  onAsk: () => void;
}) {
  const { number, question, isOpen, onToggle, onAsk } = props;
  return (
    <details
      open={isOpen}
      onToggle={(event) => {
        onToggle(event.currentTarget.open);
      }}
      className="rounded-xl border border-border bg-background/60"
    >
      <summary className="cursor-pointer rounded-xl px-4 py-3 font-semibold wrap-anywhere hover:bg-elevated">
        {number}. {question.text}
      </summary>
      <div className="px-4 pt-1 pb-4">
        <HintBox hints={question} onAsk={onAsk} />
      </div>
    </details>
  );
}

function CaseHints({ caseId }: { caseId: string }) {
  const guide = useLive(`guide:${caseId}`, () => guidance.get(caseId));
  const { ask, dialog } = useAsking(caseId);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const { open, showIn } = useDesktop.getState();
  if (guide === undefined) return null;
  if (guide === null) return <NoCase>Este caso já foi encerrado.</NoCase>;

  const { questions, places } = guide;
  const suggestedId = suggestQuestion(questions);
  const setOpen = (id: string, isOpen: boolean) => {
    setOpenIds((now) => [...now.filter((other) => other !== id), ...(isOpen ? [id] : [])]);
  };
  const left = places.filter((place) => describePlace(place) !== "");

  return (
    <div className="relative h-full">
      <div className="flex h-full flex-col gap-6 overflow-auto p-5 text-sm *:shrink-0">
        {guide.hints === "ready" && (
          <>
            <section className="flex items-center gap-4">
              <LanternObject className="size-18 shrink-0" />
              <div>
                <h3 className={sectionTitle}>Não sabe por onde ir?</h3>
                <p className="mt-1 text-text-secondary">
                  {suggestedId === null
                    ? "Você já recebeu as direções que havia. O que resta são respostas, nos quesitos abaixo."
                    : "Receba uma direção para o próximo passo. Ela nunca entrega a resposta."}
                </p>
                {suggestedId !== null && (
                  <Button
                    tone="primary"
                    className="mt-3"
                    onClick={() => {
                      setOpen(suggestedId, true);
                      ask(suggestedId, null);
                    }}
                  >
                    Me dê uma direção
                  </Button>
                )}
              </div>
            </section>
            <section aria-label="Dicas por quesito" className="flex flex-col gap-2">
              <h3 className={sectionTitle}>Ou escolha o que quer descobrir</h3>
              {questions.map((question, index) => (
                <Question
                  key={question.id}
                  number={index + 1}
                  question={question}
                  isOpen={openIds.includes(question.id)}
                  onToggle={(isOpen) => {
                    setOpen(question.id, isOpen);
                  }}
                  onAsk={() => {
                    ask(question.id, question.nextLevel);
                  }}
                />
              ))}
            </section>
          </>
        )}
        {guide.hints === "off" && (
          <section>
            <h3 className={sectionTitle}>O modo Realista não tem dicas</h3>
            <p className="mt-1 mb-3 text-text-secondary">
              Para receber dicas neste caso, mude a dificuldade para Normal. Dá para voltar depois.
            </p>
            <Button
              onClick={() => {
                open(applicationIds.settings);
              }}
            >
              Abrir Configurações
            </Button>
          </section>
        )}
        {guide.hints === "none" && (
          <section>
            <h3 className={sectionTitle}>Este caso não tem dicas próprias</h3>
            <p className="mt-1 text-text-secondary">
              Ele foi feito antes delas. O que falta abrir e as ideias abaixo ainda ajudam.
            </p>
          </section>
        )}
        <section aria-label="Ainda não aberto">
          <h3 className={sectionTitle}>Ainda não aberto</h3>
          <p className="mt-1 mb-3 text-text-secondary">
            É só uma contagem. Nem tudo aqui importa para o caso.
          </p>
          {left.length === 0 ? (
            <p>Você já abriu tudo o que está à vista.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {left.map((place) => (
                <li key={place.id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-anywhere">{place.name}</span>
                    <span className="text-text-secondary">{describePlace(place)}</span>
                  </span>
                  <Button
                    aria-label={`Abrir ${place.name}`}
                    onClick={() => {
                      showIn(applicationIds.devices, { device: place.id });
                    }}
                  >
                    Abrir
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-label="Ideias de perito">
          <h3 className={sectionTitle}>Quando nada mais aparece</h3>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-text-secondary">
            {ideas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>
        </section>
      </div>
      {dialog}
    </div>
  );
}

export function HintsApp() {
  const active = useLive("hints-case", async () => (await cases.active())?.id ?? null);
  if (active === undefined) return null;
  if (active === null) return <NoCase>Abra um caso para pedir dicas.</NoCase>;
  return <CaseHints key={active} caseId={active} />;
}
