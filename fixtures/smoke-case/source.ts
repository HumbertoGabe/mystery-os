import type { CaseSource } from "../../tools/case-builder/source.ts";

const TIME = "2026-03-02T12:00:00Z";

/** Public technical data with no story. Everything here, including answers, may be read. */
const source: CaseSource = {
  manifest: {
    id: "smoke-case",
    version: "1.0.0",
    title: "Caso de teste",
    summary: "Dados técnicos para testar a plataforma. Não tem história.",
    estimatedMinutes: 5,
    difficulty: 1,
  },
  briefing: {
    body: "# Caso de teste\n\nEste caso verifica a plataforma. Explore o **Notebook de teste**.",
    startsAt: "2026-03-10T12:30:00Z",
    timeZone: "America/Sao_Paulo",
  },
  people: [{ id: "p-0001", name: "Pessoa Um", description: "Nome usado só em testes." }],
  devices: [
    {
      id: "dev-0001",
      name: "Notebook de teste",
      kind: "laptop",
      timeZone: "America/Manaus",
      isInitial: true,
      volumes: [
        {
          id: "vol-0001",
          name: "Notebook de teste",
          time: TIME,
          children: [
            {
              id: "f-0001",
              name: "Documentos",
              children: [
                { id: "f-0002", name: "leia-me.txt", content: "Arquivo de texto de teste.\n" },
                {
                  id: "f-0003",
                  name: "tabela.csv",
                  content: "data;item;valor\n01/03/2026;B;10,50\n28/02/2026;A;9,90\n",
                },
                { id: "f-0004", name: "guia.md", content: "# Guia\n\n- um\n- dois\n" },
              ],
            },
            {
              id: "f-0005",
              name: ".oculto.txt",
              isHidden: true,
              modifiedAt: "2026-03-01T03:15:00Z",
              content: "Arquivo oculto.\n",
            },
          ],
        },
      ],
    },
    {
      id: "dev-0002",
      name: "Pen drive de teste",
      kind: "usb",
      timeZone: "America/Sao_Paulo",
      isInitial: false,
      volumes: [
        {
          id: "vol-0002",
          name: "Pen drive de teste",
          time: TIME,
          children: [{ id: "f-0100", name: "vazio.txt", content: "" }],
        },
      ],
    },
  ],
  mail: [],
  conversations: [],
  rules: [],
  hints: [],
  defaultEnding: { title: "Fim do teste", whenNotProven: "Nenhuma combinação foi reconhecida." },
};

export default source;
