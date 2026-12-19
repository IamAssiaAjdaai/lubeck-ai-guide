import type { Metadata } from "next";
import { connection } from "next/server";

import { LegalPage } from "@/components/legal/LegalPage";
import {
  CITYWALK_SUPPORT_EMAIL,
  getLegalOperator,
  LEGAL_LAST_UPDATED_DE,
  legalPhoneHref,
  legalRobots,
} from "@/lib/legal";
import { legalAlternates } from "@/lib/legalMetadata";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    title: "Impressum | CITYWALK",
    description: "Anbieterkennzeichnung für CITYWALK.",
    alternates: legalAlternates("imprint", "de"),
    robots: legalRobots(getLegalOperator()),
  };
}

export default async function ImpressumPage() {
  await connection();
  const operator = getLegalOperator();

  return (
    <LegalPage
      eyebrow="Anbieterkennzeichnung"
      title="Impressum"
      intro="Angaben zum Anbieter von CITYWALK nach dem Digitale-Dienste-Gesetz (DDG)."
      operator={operator}
      locale="de"
      page="imprint"
    >
      <section>
        <h2>Anbieter</h2>
        <address className="not-italic leading-7 text-slate-700">
          <strong className="text-slate-950">{operator.name}</strong><br />
          CITYWALK{operator.entityType === "individual" ? " (Einzelunternehmen)" : ""}<br />
          {operator.streetAddress}<br />
          {operator.postalCity}<br />
          {operator.country === "Germany" ? "Deutschland" : operator.country}
        </address>
      </section>

      {operator.representative ? (
        <section>
          <h2>Vertreten durch</h2>
          <p>{operator.representative}</p>
        </section>
      ) : null}

      <section>
        <h2>Kontakt</h2>
        <p>E-Mail: <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}`}>{CITYWALK_SUPPORT_EMAIL}</a></p>
        {operator.phone ? (
          <p>Telefon: <a href={legalPhoneHref(operator.phone)}>{operator.phone}</a></p>
        ) : null}
      </section>

      {operator.registerName || operator.registerNumber ? (
        <section>
          <h2>Registereintrag</h2>
          {operator.registerName ? <p>Register: {operator.registerName}</p> : null}
          {operator.registerNumber ? <p>Registernummer: {operator.registerNumber}</p> : null}
        </section>
      ) : null}

      {operator.vatId ? (
        <section>
          <h2>Umsatzsteuer-Identifikationsnummer</h2>
          <p>{operator.vatId}</p>
        </section>
      ) : null}

      <section>
        <h2>Hinweis zu den Inhalten</h2>
        <p>
          CITYWALK bietet Reise- und Stadtinformationen zur allgemeinen Information und für die Freizeit. Inhalte Dritter stammen vom jeweiligen Anbieter. Zwingende gesetzliche Verantwortlichkeiten bleiben unberührt.
        </p>
      </section>

      <section>
        <h2>Stand</h2>
        <p>
          {LEGAL_LAST_UPDATED_DE}
        </p>
      </section>
    </LegalPage>
  );
}
