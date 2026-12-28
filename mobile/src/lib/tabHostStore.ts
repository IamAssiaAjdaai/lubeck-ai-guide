import { useFocusEffect } from "expo-router";
import { useCallback, useSyncExternalStore } from "react";

/** Counts focused screens that draw their own bottom tab bar, so a bar can sit just above it. */
let hosts = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function useTabHostActive() {
  return useSyncExternalStore(subscribe, () => hosts > 0, () => false);
}

/** Registers one visible tab bar while its screen is focused. */
export function useRegisterTabHost() {
  useFocusEffect(useCallback(() => {
    hosts += 1; notify();
    return () => { hosts -= 1; notify(); };
  }, []));
}
