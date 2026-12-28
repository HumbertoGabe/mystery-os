import { database } from "../services/vfs/workspace.ts";
import { createCases } from "./cases.ts";

/** The cases of the running game. Tests create their own. */
export const cases = createCases(database);
