import type { NativeLocale } from "./api/contracts";

/** {n} and {total} are numbers, {name} is the next place. */
export const activeWalkBarCopy: Record<NativeLocale, { title: string; stop: string; open: string; pause: string }> = {
  en: { title: "Walk in progress", stop: "Stop {n} of {total}: {name}", open: "Continue walk", pause: "Hide walk bar" },
  de: { title: "Spaziergang läuft", stop: "Stopp {n} von {total}: {name}", open: "Spaziergang fortsetzen", pause: "Leiste ausblenden" },
  es: { title: "Paseo en curso", stop: "Parada {n} de {total}: {name}", open: "Continuar el paseo", pause: "Ocultar barra del paseo" },
  nl: { title: "Wandeling bezig", stop: "Stop {n} van {total}: {name}", open: "Wandeling hervatten", pause: "Wandelbalk verbergen" },
  da: { title: "Gåtur i gang", stop: "Stop {n} af {total}: {name}", open: "Fortsæt gåturen", pause: "Skjul gåturslinjen" },
  sv: { title: "Promenad pågår", stop: "Stopp {n} av {total}: {name}", open: "Fortsätt promenaden", pause: "Dölj promenadsfältet" },
  ar: { title: "الجولة جارية", stop: "المحطة {n} من {total}: {name}", open: "متابعة الجولة", pause: "إخفاء شريط الجولة" },
};
