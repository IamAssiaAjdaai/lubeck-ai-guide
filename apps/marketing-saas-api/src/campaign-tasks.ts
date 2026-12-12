import type { Pack, PackSelection } from "./pack.contract";

export function withPostBasedPlan(pack: Pack): Pack {
  const followUp: { action: PackSelection["days"][number]["action"]; task: string }[] = [
    { action: "einblick_planen", task: "Prüfe, ob ein eigenes Foto zu einem der Beiträge passt und dafür freigegeben ist." },
    { action: "frage_stellen", task: "Prüfe vor dem Posten, ob Interessierte dich auf dem im Beitrag genannten Weg erreichen." },
    { action: "antworten_pruefen", task: "Beantworte eingegangene Fragen persönlich." },
    { action: "woche_auswerten", task: pack.goal === "kundenbindung"
      ? "Sammle wiederkehrende Fragen deiner Kundschaft für den nächsten Beitrag."
      : "Notiere, welche Fragen du in einem nächsten Beitrag beantworten möchtest." },
  ];
  return {
    ...pack,
    days: pack.days.map(day => {
      const post = pack.posts[day.day - 1];
      return post
        ? { ...day, action: "post_veroeffentlichen", channel: post.channel, factIds: post.factIds, task: `Prüfe Beitrag ${day.day} und veröffentliche ihn bei Bedarf manuell.` }
        : { ...day, ...followUp[day.day - 4] };
    }),
  };
}
