import type { Metadata } from "next";
import Link from "next/link";

import { PublicInfoLayout } from "@/components/legal/PublicInfoLayout";

import { CITYWALK_SUPPORT_EMAIL } from "@/lib/legal";
import { legalAlternates } from "@/lib/legalMetadata";

export const metadata: Metadata = {
  title: "Hilfe | CITYWALK",
  description: "Hilfe zu Konto, Käufen, Spaziergängen, Datenschutz und Problemen mit der CITYWALK-App.",
  alternates: legalAlternates("support", "de"),
  robots: { index: true, follow: true },
};

const supportTopics = [
  {
    title: "Konto und Anmeldung",
    body: "Bei Problemen mit Anmeldung, E-Mail-Bestätigung, Passwort oder verknüpften Konten schreiben Sie uns, welche Anmeldeart Sie genutzt haben und was passiert ist. Senden Sie uns nie Ihr Passwort oder Einmalcodes.",
  },
  {
    title: "Käufe und Premium-Zugang",
    body: "Wenn Sie bereits einen Stadtpass oder Premium-Zugang gekauft haben und Hilfe brauchen, nennen Sie uns die Plattform des Kaufs und die E-Mail-Adresse Ihres CITYWALK-Kontos. Senden Sie keine Kartennummern oder Store-Passwörter.",
  },
  {
    title: "Spaziergänge, GPS und Audio",
    body: "Nennen Sie uns die Stadt, die Seite oder Aktion, die nicht funktioniert hat, Ihr Gerätemodell und die Version des Betriebssystems. Schreiben Sie auch, ob der Fehler nach einem Neustart der App wieder auftritt.",
  },
  {
    title: "Datenschutz und Kontolöschung",
    body: "Fragen zum Datenschutz senden Sie an dieselbe Adresse. Ihr Konto können Sie auch in den CITYWALK-Kontoeinstellungen oder über die unten verlinkte Seite löschen.",
  },
] as const;

export default function HilfePage() {
  return (
    <PublicInfoLayout locale="de" page="support">
      <article>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Hilfe</p>
        <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] sm:text-5xl">Brauchen Sie Hilfe mit CITYWALK?</h1>
        <p className="mt-5 text-lg leading-8 text-slate-600">
          Beschreiben Sie uns kurz das Problem und wie es entsteht. Der CITYWALK-Support braucht weder Ihr Passwort noch Ihre Kartennummer oder Ihr Store-Passwort.
        </p>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-2xl font-bold tracking-[-0.025em]">Kontakt</h2>
          <p className="mt-3 leading-7 text-slate-700">
            E-Mail: <a className="font-medium text-blue-700 underline underline-offset-4" href={"mailto:" + CITYWALK_SUPPORT_EMAIL}>{CITYWALK_SUPPORT_EMAIL}</a>
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-600">Bitte senden Sie keine Passwörter, Bestätigungscodes, vollständigen Zahlungsdaten oder andere geheime Angaben.</p>
        </section>

        <div className="mt-10 space-y-6">
          {supportTopics.map(topic => (
            <section key={topic.title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-bold">{topic.title}</h2>
              <p className="mt-3 leading-7 text-slate-700">{topic.body}</p>
            </section>
          ))}
        </div>

        <section className="mt-10">
          <h2 className="text-2xl font-bold tracking-[-0.025em]">Nützliche Links</h2>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-slate-700">
            <li><Link className="font-medium text-blue-700 underline underline-offset-4" href="/account-deletion">Konto löschen (Englisch)</Link></li>
            <li><Link className="font-medium text-blue-700 underline underline-offset-4" href="/datenschutz">Datenschutzhinweise</Link></li>
            <li><Link className="font-medium text-blue-700 underline underline-offset-4" href="/agb">Nutzungsbedingungen (AGB)</Link></li>
            <li><Link className="font-medium text-blue-700 underline underline-offset-4" href="/impressum">Impressum</Link></li>
          </ul>
        </section>

        <aside className="mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
          Der CITYWALK-Support ist kein Notdienst. Wenden Sie sich in dringenden Fällen an den örtlichen Notruf oder die zuständige Stelle.
        </aside>
      </article>

    </PublicInfoLayout>
  );
}
