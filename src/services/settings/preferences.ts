import { z } from "zod";
import type { MysteryDatabase } from "../../storage/database.ts";

// Every field has a fallback, so a value from another version never keeps the game from opening.
const volume = z.int().min(0).max(100);

const schema = z.object({
  difficulty: z.enum(["relaxed", "normal", "realistic"]).catch("normal"),
  theme: z.enum(["night", "morning"]).catch("night"),
  wallpaper: z.enum(["room", "plain"]).catch("room"),
  accent: z.enum(["lamp", "green", "sky", "lilac", "rose"]).catch("lamp"),
  /** Percent. */
  scale: z.union([z.literal(90), z.literal(100), z.literal(110), z.literal(125)]).catch(100),
  /** Files, folders and the icons of the desktop. */
  opensWith: z.enum(["single", "double"]).catch("single"),
  isMuted: z.boolean().catch(false),
  /** From 0 to 100. */
  ambienceVolume: volume.catch(50),
  effectsVolume: volume.catch(70),
  musicVolume: volume.catch(65),
  /** Music while a case is open, besides the pieces of the key moments. */
  hasSoundtrack: z.boolean().catch(true),
  hasMiniGames: z.boolean().catch(true),
  /** Applications that the player took out of a drawer and left on the desk, by ID. */
  pinnedApps: z.array(z.string()).catch([]),
  /** The short list on the wall in the beginning of each case. */
  showsFirstSteps: z.boolean().catch(true),
  /** Applications whose card the player already closed. */
  seenCards: z.array(z.string()).catch([]),
  lastBackupAt: z.iso.datetime().nullable().catch(null),
  lastReminderAt: z.iso.datetime().nullable().catch(null),
});

export type Preferences = z.infer<typeof schema>;
export type Difficulty = Preferences["difficulty"];

export const defaultPreferences: Preferences = schema.parse({});

export function parsePreferences(text: string | undefined): Preferences {
  try {
    const stored = z.record(z.string(), z.unknown()).parse(JSON.parse(text ?? "{}"));
    // Until there were volumes, `hasSound` turned everything off.
    return schema.parse({ isMuted: stored.hasSound === false, ...stored });
  } catch {
    return defaultPreferences;
  }
}

/** May run inside a transaction that includes `settings`. */
export async function readPreferences(db: MysteryDatabase): Promise<Preferences> {
  return parsePreferences((await db.settings.get("preferences"))?.value);
}

export async function changePreferences(
  db: MysteryDatabase,
  changes: Partial<Preferences>,
): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const value = { ...(await readPreferences(db)), ...changes };
    await db.settings.put({ key: "preferences", value: JSON.stringify(value) });
  });
}
