import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { createPlayer } from "./play.ts";

// Text-only player for blind playthroughs. Each run repeats the earlier actions of the session,
// which are kept in <session folder>/session.json. Use a new folder to start again.
const [packagePath, session, ...command] = process.argv.slice(2);

async function savedCommands(path: string): Promise<string[][]> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as string[][];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

if (packagePath === undefined || session === undefined) {
  console.error("Usage: node tools/case-play/cli.ts <case.mystery> <session folder> [command]");
  process.exitCode = 1;
} else {
  await mkdir(session, { recursive: true });
  const log = join(session, "session.json");
  const history = await savedCommands(log);
  const player = await createPlayer(new Uint8Array(await readFile(packagePath)));
  for (const earlier of history) await player.run(earlier);

  const { output, isChange, file } = await player.run(command);
  if (isChange) await writeFile(log, JSON.stringify([...history, command], null, 1));
  if (file) {
    // Apart from the session file, which a case file could otherwise overwrite.
    const folder = join(session, "files");
    await mkdir(folder, { recursive: true });
    const path = join(folder, basename(file.name));
    await writeFile(path, file.bytes);
    console.log(`Saved to ${path}`);
  } else {
    console.log(output);
  }
}
