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
  fileMissing: "Este arquivo não existe mais.",
  imageUnreadable:
    "Não foi possível mostrar como imagem. O conteúdo pode não corresponder à extensão.",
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
