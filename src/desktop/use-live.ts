import { useEffect, useEffectEvent, useState } from "react";
import { observe } from "../services/vfs/workspace.ts";
import { reportStorageFailure } from "./report-error.ts";

/**
 * Follows a service query. `key` must change whenever the query means something else;
 * until the new answer arrives the result is undefined, never the previous answer.
 */
export function useLive<T>(key: string, query: () => Promise<T>): T | undefined {
  const [answer, setAnswer] = useState<{ key: string; value: T }>();
  const run = useEffectEvent(query);

  useEffect(
    () =>
      observe(
        () => run(),
        (value) => {
          setAnswer({ key, value });
        },
        reportStorageFailure,
      ),
    [key],
  );

  return answer?.key === key ? answer.value : undefined;
}
