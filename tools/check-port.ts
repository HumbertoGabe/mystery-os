import { connect } from "node:net";

// Runs before dev and play so the player gets a clear message in Portuguese.
// strictPort in vite.config.ts remains the real guarantee.

function accepts(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (answer: boolean) => {
      socket.destroy();
      resolve(answer);
    };
    // Windows can take seconds to refuse a closed port; a local server answers at once.
    socket.setTimeout(500, () => {
      finish(false);
    });
    socket.once("connect", () => {
      finish(true);
    });
    socket.once("error", () => {
      finish(false);
    });
  });
}

export async function isPortTaken(port: number): Promise<boolean> {
  const answers = await Promise.all([accepts("127.0.0.1", port), accepts("::1", port)]);
  return answers.includes(true);
}

export function portTakenMessage(port: number): string {
  return [
    `A porta ${String(port)} já está em uso, então o Mystery OS não foi iniciado.`,
    `Se ele já estiver aberto em outra janela, acesse http://localhost:${String(port)}`,
    "Se não estiver, feche o programa que está usando a porta e tente de novo.",
    "A porta não muda sozinha porque o seu progresso fica salvo neste endereço.",
  ].join("\n");
}

if (import.meta.main) {
  const port = Number(process.argv[2]);
  if (await isPortTaken(port)) {
    console.error(`\n${portTakenMessage(port)}\n`);
    process.exitCode = 1;
  }
}
