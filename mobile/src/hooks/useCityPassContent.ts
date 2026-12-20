import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

export type CityPassContentState<T> =
  | Readonly<{ status: "loading" | "locked" | "error" }>
  | Readonly<{ status: "ready"; content: T }>;

/** Asks the server for City Pass content each time the screen is opened. `load` must be stable. */
export function useCityPassContent<T>(load: () => Promise<T | undefined>) {
  const [state, setState] = useState<CityPassContentState<T>>({ status: "loading" });
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++request.current;
    setState((previous) => previous.status === "ready" ? previous : { status: "loading" });
    let next: CityPassContentState<T>;
    try {
      const content = await load();
      next = content === undefined ? { status: "locked" } : { status: "ready", content };
    } catch { next = { status: "error" }; }
    if (current === request.current) setState(next);
  }, [load]);
  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current += 1; };
  }, [refresh]));
  return { state, refresh };
}
