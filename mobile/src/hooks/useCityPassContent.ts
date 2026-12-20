import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

export type CityPassContentState<T> =
  | Readonly<{ status: "loading" | "locked" | "error" }>
  | Readonly<{ status: "ready"; content: T }>;

/** Asks the server for City Pass content each time the screen is opened. `load` must be stable. */
export function useCityPassContent<T>(load: () => Promise<T | undefined>) {
  const [state, setState] = useState<CityPassContentState<T>>({ status: "loading" });
  const request = useRef(0);
  const read = useCallback(async (onFocus: boolean) => {
    const current = ++request.current;
    // A locked screen stays as it is while it checks again: the open purchase sheet
    // lives inside it and must survive the trip to the sign-in screen.
    setState((previous) => previous.status === "error" ? { status: "loading" } : previous);
    let next: CityPassContentState<T>;
    try {
      const content = await load();
      next = content === undefined ? { status: "locked" } : { status: "ready", content };
    } catch { next = { status: "error" }; }
    if (current !== request.current) return;
    setState((previous) => onFocus && next.status === "error" && previous.status === "locked" ? previous : next);
  }, [load]);
  const refresh = useCallback(() => read(false), [read]);
  useFocusEffect(useCallback(() => {
    void read(true);
    return () => { request.current += 1; };
  }, [read]));
  return { state, refresh };
}
