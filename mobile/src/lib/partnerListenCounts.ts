import { citywalkApi } from "./api/instance";

/** A published stop that belongs to a partner. */
export type PartnerStop = Readonly<{ citySlug: string; placeSlug: string }>;

/**
 * Adds one to the partner's anonymous monthly total (#495). It sends the place,
 * the language and the event only: no account, visitor id, cookie or position.
 * Places without an active partner are ignored by the server.
 */
export function countPartnerListen(stop: PartnerStop, event: "scan" | "play" | "complete", locale: string): void {
  void (async () => {
    await fetch(citywalkApi.resolveUrl("/api/listen"), {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: stop.citySlug, place: stop.placeSlug, locale, event }),
    });
  })().catch(() => undefined); // Offline visits are simply not counted.
}
