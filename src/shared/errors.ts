import type { CaseErrorCode } from "../case-engine/cases.ts";
import type { BackupErrorCode } from "../storage/backup.ts";
import type { InvestigationErrorCode } from "../services/evidence/investigation.ts";
import type { VfsErrorCode } from "../services/vfs/types.ts";

type Message = { title: string; body: string };

// Every error message the player can read lives here, so the tone stays consistent.
export const errorMessages = {
  sessionNotSaved: {
    title: "Não foi possível salvar",
    body: "As janelas abertas e o texto não salvo podem se perder se você recarregar a página.",
  },
  storageUnavailable: {
    title: "Não foi possível acessar os arquivos",
    body: "O navegador não liberou o armazenamento. Recarregue a página para tentar de novo.",
  },
  noAssociation: {
    title: "Nenhum aplicativo abre este tipo de arquivo",
    body: "Use o botão direito para escolher como abrir.",
  },
  applicationFailed: {
    title: "Este aplicativo parou de funcionar.",
    body: "O que já estava salvo continua salvo. Se acontecer de novo, exporte o diagnóstico em Configurações.",
  },
  fileMissing: "Este arquivo não existe mais.",
  imageUnreadable:
    "Não foi possível mostrar como imagem. O conteúdo pode não corresponder à extensão.",
  pdfUnreadable: "Não foi possível mostrar como PDF. O conteúdo pode não corresponder à extensão.",
  audioUnreadable:
    "Não foi possível tocar como áudio. O conteúdo pode não corresponder à extensão.",
  recordingUnreadable:
    "Não foi possível mostrar como gravação. O conteúdo pode não corresponder à extensão.",
  notText: "Este arquivo não é texto simples, então não pode ser aberto aqui.",
} as const;

export const vfsErrorMessages: Record<VfsErrorCode, Message> = {
  NOT_FOUND: { title: "Item não encontrado", body: "Ele pode ter sido movido ou excluído." },
  NAME_CONFLICT: { title: "Nome já usado", body: "Já existe um item com esse nome nesta pasta." },
  INVALID_NAME: {
    title: "Nome inválido",
    body: "Use de 1 a 255 caracteres, sem barra, e evite usar só pontos.",
  },
  WRONG_KIND: { title: "Tipo incorreto", body: "Essa ação não serve para este tipo de item." },
  INVALID_MOVE: {
    title: "Não é possível mudar este item",
    body: "Uma pasta não cabe dentro dela mesma, e as pastas do sistema ficam onde estão.",
  },
  READ_ONLY: {
    title: "Somente leitura",
    body: "Este dispositivo está protegido contra gravação. Copie o arquivo para a estação de trabalho.",
  },
  QUOTA_EXCEEDED: {
    title: "Sem espaço",
    body: "O navegador não tem mais espaço para salvar. Exclua arquivos e esvazie a lixeira.",
  },
};

export const caseErrorMessages: Record<CaseErrorCode, Message> = {
  NOT_A_PACKAGE: {
    title: "Este arquivo não é um caso",
    body: "Ele pode estar incompleto. Baixe de novo e tente importar outra vez.",
  },
  TOO_LARGE: { title: "Caso grande demais", body: "O arquivo passa do limite que o jogo aceita." },
  NEWER_FORMAT: {
    title: "O jogo precisa ser atualizado",
    body: "Este caso usa um formato mais novo do que esta versão do Mystery OS entende.",
  },
  INVALID_CONTENT: {
    title: "O caso está danificado",
    body: "Nada foi instalado. Peça o arquivo de novo a quem criou o caso.",
  },
  ALREADY_INSTALLED: { title: "Caso já instalado", body: "Esta versão já está na lista." },
  RESET_REQUIRED: {
    title: "O caso precisa ser reiniciado",
    body: "Esta versão mudou itens que você já usou.",
  },
  QUOTA_EXCEEDED: {
    title: "Sem espaço para o caso",
    body: "Nada foi instalado. Libere espaço no computador e tente de novo.",
  },
};

export const backupErrorMessages: Record<BackupErrorCode, Message> = {
  NOT_A_BACKUP: {
    title: "Este arquivo não é um backup",
    body: "Escolha um arquivo .mystery-backup inteiro. Nada mudou no jogo.",
  },
  NEWER_BACKUP: {
    title: "O jogo precisa ser atualizado",
    body: "Este backup foi feito por uma versão mais nova do Mystery OS. Nada mudou no jogo.",
  },
  DAMAGED_BACKUP: {
    title: "O backup está danificado",
    body: "Ele não pode ser restaurado. Nada mudou no jogo.",
  },
};

export const investigationErrorMessages: Record<InvestigationErrorCode, Message> = {
  ...vfsErrorMessages,
  NO_ORIGIN: {
    title: "Este arquivo não veio de um dispositivo",
    body: "Só itens dos dispositivos, suas cópias e o que sai deles podem ser evidência.",
  },
  CASE_NOT_OPEN: {
    title: "O caso deste item não está aberto",
    body: "Abra o caso na Central de casos e tente de novo.",
  },
  CASE_CLOSED: {
    title: "O caso está encerrado",
    body: "O laudo já foi entregue. Reinicie o caso para investigar de novo.",
  },
  NOT_AN_ARCHIVE: {
    title: "Não há nada para extrair",
    body: "O conteúdo deste arquivo não é um ZIP.",
  },
  DAMAGED: { title: "Não foi possível extrair", body: "O arquivo ZIP está danificado." },
  TOO_LARGE: { title: "Não foi possível extrair", body: "O conteúdo do ZIP é grande demais." },
  UNSUPPORTED: {
    title: "Não foi possível extrair",
    body: "Este ZIP usa uma compactação que o Mystery OS não conhece.",
  },
  NOT_PROTECTED: {
    title: "Este arquivo não tem proteção",
    body: "Este não é um arquivo protegido que o Cofre conheça.",
  },
  WRONG_ORDER: {
    title: "Os pedaços não se encaixam",
    body: "Nesta ordem o arquivo não fecha. Olhe onde cada frase para e onde a outra continua.",
  },
  WRONG_PASSWORD: { title: "O arquivo não abriu", body: "Essa senha não funcionou." },
};
