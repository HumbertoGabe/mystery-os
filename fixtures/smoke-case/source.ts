import { fromBase64 } from "../../src/services/crypto/bytes.ts";
import { encodeSteps, type CodecStep } from "../../src/services/forensics/codecs.ts";
import { withMetadata } from "../../tools/case-builder/exif.ts";
import { resolveItem } from "../../tools/case-builder/seal.ts";
import { INCLUDE, OMIT, type CaseSource, type SourceItem } from "../../tools/case-builder/source.ts";
import { recording } from "../../tools/case-builder/recording.ts";
import { callLog, contactList } from "../../tools/case-builder/phone.ts";
import { mix, paintSound, tones, toWav } from "../../tools/case-builder/sound.ts";
import { writePdf } from "./pdf.ts";
import { photo } from "./photo.ts";

const RATE = 8000;
/** The letters "M7" in the spectrogram, under the keys of a phone. */
const painted = [
  "..#...#..#####..",
  "..##.##......#..",
  "..#.#.#.....#...",
  "..#...#....#....",
  "..#...#....#....",
];

/** A square that crosses the picture. */
const frame = (step: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#31403c"/><path d="M0 270h640v90H0z" fill="#52615a"/><rect x="${String(40 + step * 130)}" y="190" width="70" height="110" fill="#c9b27c"/></svg>`;

const TIME = "2026-03-02T12:00:00Z";
const note: SourceItem = { extractedFrom: "f-0007", path: "leia.txt" };
const secret: SourceItem = {
  decryptedFrom: { extractedFrom: "f-0007", path: "interno/segredo.cofre" },
};
const steps: CodecStep[] = [{ codec: "base64" }];
const encoded = new TextDecoder().decode(encodeSteps(new TextEncoder().encode("Águia 7"), steps));

/** Public technical data with no story. Everything here, including answers, may be read. */
const source: CaseSource = {
  manifest: {
    id: "smoke-case",
    version: "1.20.0",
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
  people: [
    { id: "p-0001", name: "Pessoa Um", description: "Nome usado só em testes." },
    { id: "p-0002", name: "Pessoa Dois", description: "Outro nome de teste." },
  ],
  devices: [
    {
      id: "dev-0001",
      name: "Notebook de teste",
      kind: "laptop",
      timeZone: "America/Manaus",
      isInitial: true,
      profile: {
        owner: "Pessoa Dois",
        model: "Caderno T1",
        system: "Janela 5",
        wallpaper: "f-0006",
        capacityGb: 256,
        storage: [
          { label: "Fotos", gb: 48 },
          { label: "Documentos", gb: 6.5 },
        ],
        apps: [
          { name: "Planilhas", about: "Editor de tabelas.", gb: 1.2, lastUsedAt: "2026-03-01T19:00:00Z" },
          { name: "Paciência", about: "Jogo de cartas.", gb: 0.1 },
        ],
      },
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
                {
                  id: "f-0006",
                  name: "foto.jpg",
                  modifiedAt: "2026-03-01T14:00:00Z",
                  content: withMetadata(fromBase64(photo), {
                    make: "Marca de teste",
                    model: "Modelo 1",
                    takenAt: "2026:02:27 22:41:09",
                    gps: { latitude: -3.1, longitude: -60.025 },
                  }),
                },
                {
                  id: "f-0010",
                  name: "recado.wav",
                  content: toWav(
                    mix(
                      tones("5551", RATE),
                      paintSound(painted, { rate: RATE, seconds: 3, lowest: 2200, highest: 3400 }),
                    ),
                    RATE,
                  ),
                },
                {
                  // The bar on the first page only covers the name, which is still in the file.
                  id: "f-0011",
                  name: "relatorio.pdf",
                  content: writePdf(
                    [
                      [
                        { text: "Documento de teste", y: 240 },
                        { text: "Codigo coberto: KX-31", y: 200, isCovered: true },
                      ],
                      [{ text: "Segunda pagina de teste", y: 240 }],
                    ],
                    {
                      Author: "Pessoa Dois",
                      Creator: "Escritor 3",
                      CreationDate: "D:20260226101500-04'00'",
                    },
                  ),
                },
                {
                  id: "f-0009",
                  name: "portao.cam",
                  content: recording(
                    "Câmera de teste",
                    ["22:14:03", "22:14:08", "22:14:13", "22:31:40", "22:31:45"].map((clock, step) => ({
                      at: `2026-03-01 ${clock}`,
                      image: frame(step),
                      extension: "svg",
                    })),
                  ),
                },
                {
                  // A ZIP with the wrong extension, on purpose.
                  id: "f-0007",
                  name: "imagem.jpg",
                  content: {
                    zip: {
                      "leia.txt": "Apelido de teste: Águia 7.\n",
                      "interno/segredo.cofre": {
                        lock: {
                          id: "lock-0001",
                          password: "Águia 7",
                          passwordFact: "k-0002",
                          story: {
                            owner: "p-0001",
                            passwordFrom: "nickname",
                            reason: "Motivo de teste.",
                            reveals: "k-0003",
                            then: { asks: "Pergunta de teste?" },
                          },
                        },
                        name: "codigo.txt",
                        content: "Código do teste: AB-1234.\n",
                      },
                    },
                  },
                },
              ],
            },
            {
              id: "f-0005",
              name: ".oculto.txt",
              isHidden: true,
              modifiedAt: "2026-03-01T03:15:00Z",
              content: `Arquivo oculto. Texto codificado: ${encoded}\n`,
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
          children: [
            { id: "f-0100", name: "vazio.txt", content: "" },
            { id: "f-0101", name: "etiqueta.txt", content: "Etiqueta: PD-55.\n" },
          ],
        },
      ],
    },
    {
      id: "dev-0003",
      name: "Celular de teste",
      kind: "phone",
      timeZone: "America/Sao_Paulo",
      isInitial: false,
      profile: {
        owner: "Pessoa Um",
        model: "Fone T2",
        system: "Bolso 9",
        colors: ["#35506b", "#c98a6b"],
        capacityGb: 64,
        storage: [{ label: "Fotos", gb: 21 }],
        apps: [
          { name: "Receitas", about: "Guarda receitas de bolo.", gb: 0.3, lastUsedAt: "2026-02-28T13:00:00Z" },
        ],
      },
      volumes: [
        {
          id: "vol-0003",
          name: "Celular de teste",
          time: TIME,
          children: [{ id: "f-0200", name: "lembrete.txt", content: "Lembrete de teste. Ver paginas.example/reservada\n" },
            { id: "f-0201", name: "quadro.svg", content: frame(1) },
          ],
        },
      ],
    },
  ],
  mail: [
    {
      id: "m-0001",
      deviceId: "dev-0001",
      folder: "Entrada",
      threadId: "m-0001",
      from: "Pessoa Um <um@teste.example>",
      to: ["dois@teste.example"],
      cc: ["tres@teste.example"],
      subject: "Planilha de teste",
      body: "Segue a tabela.\n\nPessoa Um",
      sentAt: "2026-03-01T18:30:00Z",
      isRead: true,
      headers: [
        ["Return-Path", "<outro@diferente.example>"],
        ["Received", "from host-7.diferente.example by mx.teste.example; Sun, 01 Mar 2026 18:30:09 GMT"],
        ["Date", "Sun, 01 Mar 2026 18:30:00 GMT"],
        ["From", "Pessoa Um <um@teste.example>"],
        ["Reply-To", "outro@diferente.example"],
        ["To", "dois@teste.example"],
        ["Subject", "Planilha de teste"],
        ["Message-ID", "<100@diferente.example>"],
      ],
      attachmentIds: ["f-0003"],
    },
    {
      id: "m-0002",
      deviceId: "dev-0001",
      folder: "Enviados",
      threadId: "m-0001",
      from: "Pessoa Dois <dois@teste.example>",
      to: ["um@teste.example"],
      cc: [],
      subject: "Re: Planilha de teste",
      body: "Recebi. O número do pedido é 7788.",
      sentAt: "2026-03-01T19:05:00Z",
      isRead: true,
      attachmentIds: [],
    },
    {
      id: "m-0003",
      deviceId: "inbox",
      folder: "Entrada",
      threadId: "m-0003",
      from: "Cliente de teste <cliente@teste.example>",
      to: ["pericia@teste.example"],
      cc: [],
      subject: "Pen drive encontrado",
      body: "Enviamos um pen drive de teste. A etiqueta está anexada.",
      sentAt: "2026-03-10T13:00:00Z",
      isRead: false,
      attachmentIds: ["f-0101"],
    },
    {
      id: "m-0004",
      deviceId: "inbox",
      folder: "Entrada",
      threadId: "m-0004",
      from: "Colega de teste <colega@teste.example>",
      to: ["pericia@teste.example"],
      cc: [],
      subject: "Sobre o seu laudo",
      body: "O laudo voltou. Olhe de novo a imagem que não abre.",
      sentAt: "2026-03-10T15:00:00Z",
      isRead: false,
      attachmentIds: [],
    },
  ],
  conversations: [
    {
      id: "c-0001",
      deviceId: "dev-0001",
      sharedId: "s-0001",
      title: "Pessoa Um",
      // The first one is the owner of the device.
      participants: ["Pessoa Dois", "Pessoa Um"],
      messages: [
        {
          id: "m-0101",
          sender: "Pessoa Um",
          sentAt: "2026-02-28T02:50:00Z",
          text: "Olha a foto que eu tirei.",
          attachmentIds: ["f-0006"],
        },
        {
          id: "m-0102",
          sender: "Pessoa Dois",
          sentAt: "2026-02-28T12:15:00Z",
          text: "Encontro às 15h no portão azul.",
          attachmentIds: [],
        },
      ],
    },
    {
      // The same conversation, as the other person's phone holds it.
      id: "c-0002",
      deviceId: "dev-0003",
      sharedId: "s-0001",
      title: "Pessoa Dois",
      participants: ["Pessoa Um", "Pessoa Dois"],
      messages: [
        {
          id: "m-0201",
          sender: "Pessoa Um",
          sentAt: "2026-02-28T02:50:00Z",
          text: "Olha a foto que eu tirei.",
          attachmentIds: [],
        },
        {
          id: "m-0202",
          sender: "Pessoa Dois",
          sentAt: "2026-02-28T12:15:00Z",
          text: "Encontro às 15h no portão azul.",
          attachmentIds: [],
        },
        {
          id: "m-0203",
          sender: "Pessoa Um",
          sentAt: "2026-02-28T12:20:00Z",
          text: "Esta mensagem só existe no celular.",
          attachmentIds: [],
        },
      ],
    },
  ],
  rules: [
    {
      id: "r-0001",
      when: { type: "unlocked", lockId: "lock-0001" },
      then: [
        { type: "notify", title: "Aviso de teste", body: "O arquivo protegido foi aberto." },
        { type: "addDevice", deviceId: "dev-0002" },
        { type: "revealQuestion", questionId: "q-0004" },
        { type: "deliverToInbox", messageId: "m-0003" },
      ],
    },
    {
      id: "r-0002",
      when: { type: "opened", targetId: "f-0101" },
      then: [{ type: "addDevice", deviceId: "dev-0003" }],
    },
    {
      id: "r-0003",
      when: { type: "contradiction", targetIds: ["f-0002", "f-0006"] },
      then: [
        { type: "notify", title: "Contradição de teste", body: "O texto e a foto não combinam." },
      ],
    },
    {
      id: "r-0004",
      when: { type: "reportFailed", times: 1 },
      then: [{ type: "deliverToInbox", messageId: "m-0004" }],
    },
    {
      id: "r-0006",
      when: { type: "requestGranted", requestId: "rq-0001" },
      then: [{ type: "notify", title: "Registro de teste", body: "O registro chegou." }],
    },
    {
      id: "r-0005",
      when: { type: "identified", count: 3 },
      then: [{ type: "notify", title: "Fichas de teste", body: "As três fichas estão certas." }],
    },
  ],
  hints: [
    {
      factId: "k-0001",
      questionId: "q-0001",
      order: 1,
      needsFacts: [],
      reachedWhen: { type: "opened", targetId: "f-0002" },
      texts: ["Olhe a pasta Documentos.", "Abra leia-me.txt.", "É a opção B."],
    },
    {
      factId: "k-0002",
      questionId: "q-0002",
      order: 2,
      needsFacts: [],
      reachedWhen: {
        type: "any",
        of: [
          { type: "opened", targetId: await resolveItem(note) },
          { type: "unlocked", lockId: "lock-0001" },
        ],
      },
      texts: [
        "Uma das imagens não é uma imagem.",
        "Extraia imagem.jpg e leia o que sair.",
        "A senha é Águia 7.",
      ],
    },
    {
      factId: "k-0003",
      questionId: "q-0002",
      order: 3,
      needsFacts: ["k-0002"],
      reachedWhen: { type: "opened", targetId: await resolveItem(secret) },
      texts: [
        "O arquivo protegido saiu da mesma imagem.",
        "Abra segredo.cofre no Cofre.",
        "O código é AB-1234.",
      ],
    },
    {
      factId: "k-0004",
      questionId: "q-0003",
      order: 4,
      needsFacts: [],
      reachedWhen: { type: "analyzed", targetId: "f-0006", tool: "metadata" },
      texts: ["Olhe foto.jpg.", "Use Metadados.", "Foi em 27/02/2026, às 22:41."],
    },
    {
      factId: "k-0005",
      questionId: "q-0004",
      order: 5,
      needsFacts: [],
      reachedWhen: { type: "opened", targetId: "f-0101" },
      texts: ["Olhe o pen drive.", "Abra etiqueta.txt.", "Está escrito PD-55."],
    },
  ],
  facts: [
    {
      id: "k-0001",
      requiredFor: ["q-0001"],
      sources: [
        {
          item: "f-0002",
          needsFacts: [],
          proof: { check: "textContains", value: "Arquivo de texto de teste." },
        },
        { item: "f-0004", needsFacts: [], proof: { check: "textContains", value: "# Guia" } },
      ],
    },
    {
      id: "k-0002",
      requiredFor: ["q-0002"],
      sources: [
        {
          item: note,
          needsFacts: [],
          proof: { check: "textContains", value: "Águia 7" },
        },
        {
          item: "f-0005",
          needsFacts: [],
          proof: { check: "decodes", steps, input: encoded, contains: "Águia 7" },
        },
      ],
    },
    {
      id: "k-0003",
      requiredFor: ["q-0002"],
      sources: [
        {
          item: secret,
          needsFacts: ["k-0002"],
          proof: { check: "textContains", value: "AB-1234" },
        },
      ],
    },
    {
      id: "k-0004",
      requiredFor: ["q-0003"],
      sources: [
        {
          item: "f-0006",
          needsFacts: [],
          proof: { check: "metadata", field: "DateTimeOriginal", value: "2026:02:27 22:41:09" },
        },
        { item: "f-0006", needsFacts: [], proof: { check: "visual", note: "Formas simples." } },
      ],
    },
    {
      id: "k-0005",
      requiredFor: ["q-0004"],
      sources: [
        {
          item: "f-0101",
          needsFacts: [],
          proof: { check: "textContains", value: "PD-55" },
        },
      ],
    },
  ],
  questions: [
    {
      id: "q-0001",
      text: "Qual opção é a certa neste teste? (É a B.)",
      type: "single",
      options: [
        { id: "o-0001", label: "Opção A" },
        { id: "o-0002", label: "Opção B" },
      ],
      accepted: ["o-0002"],
      acceptedEvidence: ["f-0002"],
      minimumEvidence: 1,
    },
    {
      id: "q-0002",
      text: "Qual é o código do arquivo protegido?",
      type: "code",
      accepted: ["AB-1234", "1234"],
      acceptedEvidence: [secret],
      minimumEvidence: 1,
    },
    {
      id: "q-0003",
      text: "Quando a foto foi tirada?",
      type: "date",
      precision: "minute",
      timeZone: "America/Manaus",
      accepted: ["2026-02-27T22:41"],
      acceptedEvidence: ["f-0006"],
      minimumEvidence: 1,
    },
    {
      id: "q-0004",
      text: "O que está escrito na etiqueta do pen drive?",
      type: "code",
      startsHidden: true,
      accepted: ["PD-55"],
      acceptedEvidence: ["f-0101"],
      minimumEvidence: 1,
    },
  ],
  transcripts: [
    { item: "f-0010", text: "[Quatro toques de telefone, os três primeiros iguais. Um chiado agudo por cima.]" },
  ],
  map: {
    title: "Área de teste",
    north: -3.09,
    west: -60.035,
    width: 3000,
    height: 2000,
    areas: [
      { kind: "water", points: [[0, 1650], [900, 1600], [1900, 1720], [3000, 1640], [3000, 2000], [0, 2000]], label: "Rio de teste" },
      { kind: "park", points: [[1300, 420], [1900, 420], [1900, 880], [1300, 880]], label: "Praça de teste" },
      { kind: "block", points: [[340, 420], [1180, 420], [1180, 880], [340, 880]] },
      { kind: "block", points: [[2020, 420], [2700, 420], [2700, 880], [2020, 880]] },
      { kind: "building", points: [[520, 520], [760, 520], [760, 700], [520, 700]] },
    ],
    roads: [
      { name: "Avenida Um", points: [[0, 350], [3000, 350]], width: 26 },
      { name: "Rua Dois", points: [[0, 950], [1500, 950], [3000, 1100]], width: 16 },
      { name: "Rua Três", points: [[1240, 0], [1240, 1580]], width: 16 },
      { name: "Rua Quatro", points: [[1960, 0], [1960, 1660]], width: 16 },
    ],
    places: [
      { id: "mp-0001", name: "Biblioteca de teste", x: 640, y: 610 },
      { id: "mp-0002", name: "Estação de teste", x: 2350, y: 640 },
    ],
  },
  deleted: [
    {
      id: "f-0400",
      deviceId: "dev-0001",
      name: "sequência.txt",
      path: "Documentos",
      deletedAt: "2026-03-01T16:00:00Z",
      pieces: ["A primeira parte termina no me", "io de uma palavra, e a segunda ter", "mina aqui: código TUCANO."],
      order: [2, 0, 1],
    },
    {
      id: "f-0401",
      deviceId: "dev-0001",
      name: "incompleto.txt",
      path: "Documentos/Antigos",
      deletedAt: "2026-02-27T16:00:00Z",
      pieces: ["O começo está aqui. ", { lost: 30 }, " O fim também."],
    },
  ],
  tables: [
    {
      id: "tb-0001",
      title: "Veículos de teste",
      description: "Placas inventadas.",
      columns: [
        { label: "Placa", type: "text" },
        { label: "Cor", type: "text" },
        { label: "Responsável", type: "text" },
      ],
      rows: Array.from({ length: 24 }, (_, index) => ({
        id: `rw-${String(index + 1).padStart(4, "0")}`,
        cells: [
          `TST-${String(1000 + index * 37)}`,
          ["Azul", "Prata", "Vermelho"][index % 3] ?? "",
          index === 7 ? "Pessoa Três" : `Registro ${String(index + 1)}`,
        ],
      })),
    },
    {
      id: "tb-0002",
      deviceId: "dev-0001",
      title: "Páginas visitadas",
      description: "Histórico do navegador.",
      columns: [
        { label: "Quando", type: "time" },
        { label: "Endereço", type: "address" },
        { label: "Como chegou", type: "text" },
      ],
      rows: [
        { id: "rw-0101", cells: ["2026-03-01T14:10:00Z", "paginas.example", "Digitou o endereço"] },
        { id: "rw-0102", cells: ["2026-03-01T14:12:00Z", "paginas.example/portao", "Clicou em um link"] },
      ],
    },
    {
      id: "tb-0003",
      deviceId: "dev-0001",
      title: "Pen drives conectados",
      description: "Registro do sistema.",
      columns: [
        { label: "Aparelho", type: "text" },
        { label: "Número de série", type: "text" },
        { label: "Primeira conexão", type: "time" },
        { label: "Última remoção", type: "time" },
      ],
      rows: [
        {
          id: "rw-0201",
          cells: ["Pen drive de teste", "PD55-0001", "2026-02-20T12:00:00Z", "2026-03-01T15:00:00Z"],
        },
      ],
    },
    callLog({ id: "tb-0004", deviceId: "dev-0003" }, [
      { id: "rw-0301", at: "2026-02-28T12:40:00Z", who: "Pessoa Dois", type: "Feita", lasted: "2 min 10 s" },
      { id: "rw-0302", at: "2026-03-01T01:05:00Z", who: "(11) 5550-0199", type: "Perdida" },
    ]),
    contactList({ id: "tb-0005", deviceId: "dev-0003" }, [
      { id: "rw-0401", name: "Pessoa Dois", phone: "(92) 5550-0102", note: "Do teste" },
      { id: "rw-0402", name: "Padaria", phone: "(11) 5550-0133" },
    ]),
  ],
  pages: [
    {
      id: "pg-0001",
      address: "www.paginas.example",
      title: "Páginas de teste",
      body: "# Bem-vindo\n\nEsta página existe só para testar o navegador. Veja também o [portão azul](paginas.example/portao).",
      keywords: ["início"],
      isIndexed: true,
    },
    {
      id: "pg-0002",
      address: "paginas.example/portao",
      title: "Portão azul",
      body: "O portão azul abre às **15h**.\n\n- [Voltar ao início](https://paginas.example/)\n- [Página que não existe](paginas.example/nada)",
      keywords: [],
      isIndexed: true,
    },
    {
      id: "pg-0003",
      address: "paginas.example/reservada",
      title: "Página reservada",
      body: "Esta página não aparece na busca.",
      keywords: [],
      isIndexed: false,
    },
  ],
  requests: [
    {
      id: "rq-0001",
      title: "Registro de entrada",
      recipient: "Setor de teste",
      description: "Pede o registro de entrada de teste. Mostre que a tabela foi mesmo recebida.",
      accepts: ["m-0002", "st-0003"],
      minimum: 1,
      granted: "O pedido foi aceito.",
      denied: "Nada do que foi anexado mostra que a tabela foi recebida.",
    },
  ],
  interviews: [
    {
      id: "iv-0001",
      name: "Pessoa Dois",
      description: "Aparece nos e-mails de teste.",
      greeting: "Pode perguntar.",
      topics: [
        {
          id: "tp-0001",
          question: "Você recebeu a tabela?",
          statements: [
            { id: "st-0001", text: "Não recebi tabela nenhuma." },
            { id: "st-0002", text: "Também não conheço nenhum portão azul." },
          ],
        },
        {
          id: "tp-0002",
          question: "Qual era o número do pedido?",
          needs: { type: "opened", targetId: "st-0003" },
          statements: [{ id: "st-0004", text: "Era o 7788." }],
        },
      ],
      confrontations: [
        {
          id: "cf-0001",
          statementId: "st-0001",
          accepts: ["m-0002"],
          statements: [{ id: "st-0003", text: "Está bem, eu recebi. Foi no dia primeiro." }],
        },
      ],
      deflections: ["Não vejo o que isso tem a ver.", "E o que isso prova?"],
      goodbye: "Já respondi o bastante por hoje.",
    },
  ],
  sheets: {
    lists: [
      {
        id: "li-0001",
        label: "Nome",
        options: [
          { id: "o-0101", label: "Pessoa Um" },
          { id: "o-0102", label: "Pessoa Dois" },
          { id: "o-0103", label: "Pessoa Três" },
        ],
      },
      {
        id: "li-0002",
        label: "Papel no teste",
        options: [
          { id: "o-0201", label: "Tirou a foto" },
          { id: "o-0202", label: "Recebeu a tabela" },
          { id: "o-0203", label: "Não aparece" },
        ],
      },
    ],
    // The answers follow the order of the options.
    sheets: [
      {
        id: "sh-0001",
        title: "Quem estava com a câmera?",
        itemId: "f-0006",
        focus: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
        answers: ["o-0101", "o-0201"],
        needsFacts: ["k-0004"],
      },
      {
        id: "sh-0002",
        title: "Quem respondeu ao e-mail?",
        answers: ["o-0102", "o-0202"],
        needsFacts: [],
      },
      {
        id: "sh-0003",
        title: "Quem falta?",
        answers: ["o-0103", "o-0203"],
        needsFacts: [],
      },
    ],
  },
  groups: [{ id: "gr-0001", questionIds: ["q-0001", "q-0002"] }],
  decisions: [
    {
      id: "dc-0001",
      kind: "version",
      text: "A tabela foi recebida?",
      options: [
        { id: "o-0301", label: "Vale o depoimento: não foi" },
        { id: "o-0302", label: "Vale a mensagem: foi" },
      ],
    },
    {
      id: "dc-0002",
      kind: "private",
      text: "O arquivo protegido traz uma anotação pessoal.",
      appearsWhen: { type: "unlocked", lockId: "lock-0001" },
    },
  ],
  endings: [
    {
      id: "e-0003",
      when: [{ questionId: "q-0001", answers: ["o-0001"] }],
      needs: { path: { type: "requestGranted", requestId: "rq-0001" } },
      body: { title: "Final do caminho", whenNotProven: "A opção A foi escolhida depois do pedido." },
    },
    {
      id: "e-0001",
      when: [
        { questionId: "q-0001", answers: ["o-0002"] },
        { questionId: "q-0002", answers: ["AB-1234", "1234"] },
      ],
      body: {
        title: "Final certo",
        whenProven: "Versão comprovada do final certo.",
        whenNotProven: "Versão sem prova do final certo.",
        passages: [
          {
            needs: { choices: [{ decisionId: "dc-0001", optionId: "o-0302" }] },
            text: "O laudo adotou a mensagem.",
          },
          {
            needs: { choices: [{ decisionId: "dc-0002", optionId: INCLUDE }] },
            text: "A anotação pessoal ficou pública.",
          },
          {
            needs: { choices: [{ decisionId: "dc-0002", optionId: OMIT }] },
            text: "A anotação pessoal ficou guardada.",
          },
          { needs: { evidence: 3 }, text: "Ninguém contestou as provas." },
        ],
      },
    },
    {
      id: "e-0002",
      when: [{ questionId: "q-0001", answers: ["o-0001"] }],
      body: { title: "Final errado", whenNotProven: "A opção A foi escolhida." },
    },
  ],
  defaultEnding: { title: "Fim do teste", whenNotProven: "Nenhuma combinação foi reconhecida." },
  resolution:
    "A opção certa é a B.\n\nO código é AB-1234, a foto é de 27/02/2026, às 22:41, e na etiqueta está escrito PD-55.",
  revelations: [
    { text: "A senha estava dentro de uma imagem que não era imagem.", items: [note] },
    { text: "O código estava no arquivo protegido.", items: [secret] },
    { text: "A foto guardava a hora em que foi tirada.", items: ["f-0006", "m-0101"] },
  ],
};

export default source;
