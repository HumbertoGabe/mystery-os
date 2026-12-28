import { liveQuery } from "dexie";
import { openDatabase } from "../../storage/database.ts";
import { createVfs } from "./vfs.ts";

export const database = openDatabase();

/** The one file system of the running game. Tests create their own. */
export const vfs = createVfs(database);

/** Runs a query now and again whenever something it read changes. Returns the unsubscriber. */
export function observe<T>(
  query: () => Promise<T>,
  onValue: (value: T) => void,
  onError: (error: unknown) => void,
): () => void {
  // Must be an async function: Dexie only tracks native awaits in functions declared async,
  // and otherwise fails now and then with PrematureCommitError.
  const subscription = liveQuery(async () => query()).subscribe({ next: onValue, error: onError });
  return () => {
    subscription.unsubscribe();
  };
}
