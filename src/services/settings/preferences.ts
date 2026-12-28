import { z } from "zod";
import type { MysteryDatabase } from "../../storage/database.ts";

// Every field has a fallback, so a value from another version never keeps the game from opening.
const schema = z.object({
  difficulty: z.enum(["relaxed", "normal", "realistic"]).catch("normal"),
  wallpaper: z.enum(["contours", "grid", "plain"]).catch("contours"),
  accent: z.enum(["blue", "teal", "violet", "amber", "rose"]).catch("blue"),
  /** Percent. */
  scale: z.union([z.literal(90), z.literal(100), z.literal(110), z.literal(125)]).catch(100),
  hasSound: z.boolean().catch(true),
  /** Applications whose card the player already closed. */
  seenCards: z.array(z.string()).catch([]),
  lastBackupAt: z.iso.datetime().nullable().catch(null),
  lastReminderAt: z.iso.datetime().nullable().catch(null),
});

export type Preferences = z.infer<typeof schema>;
export type Difficulty = Preferences["difficulty"];

export const defaultPreferences: Preferences = schema.parse({});

function parse(text: string | undefined): Preferences {
  try {
    return schema.parse(JSON.parse(text ?? "{}"));
  } catch {
    return defaultPreferences;
  }
}

/** May run inside a transaction that includes `settings`. */
export async function readPreferences(db: MysteryDatabase): Promise<Preferences> {
  return parse((await db.settings.get("preferences"))?.value);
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
