import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";

import { LegalPage } from "@/components/legal/LegalPage";
import {
  CITYWALK_SUPPORT_EMAIL,
  getLegalOperator,
  LEGAL_LAST_UPDATED_DE,
  legalRobots,
} from "@/lib/legal";
import { legalAlternates } from "@/lib/legalMetadata";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    title: "AGB | CITYWALK",
    description: "Bedingungen für die Nutzung von CITYWALK, einschließlich Konto, kostenpflichtigem Zugang, Abos, KI-Guide und Spaziergängen.",
    alternates: legalAlternates("terms", "de"),
    robots: legalRobots(getLegalOperator()),
  };
}

export default async function AgbPage() {
  await connection();
  const operator = getLegalOperator();

  return (
    <LegalPage
      eyebrow="AGB"
      title="Nutzungsbedingungen (AGB)"
      intro="Diese Bedingungen regeln die Nutzung von Website, App, Stadtinhalten, KI-Guide und kostenpflichtigem Zugang von CITYWALK. Zwingende Verbraucherrechte bleiben unberührt."
      operator={operator}
      locale="de"
      page="terms"
    >
      <section>
        <h2>1. Anbieter und Geltungsbereich</h2>
        <p>
          CITYWALK wird angeboten von <strong>{operator.name}</strong>, handelnd unter CITYWALK{operator.entityType === "individual" ? " (Einzelunternehmen)" : ""}, {operator.streetAddress}, {operator.postalCity}, {operator.country === "Germany" ? "Deutschland" : operator.country}. Kontakt: <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}`}>{CITYWALK_SUPPORT_EMAIL}</a>.
        </p>
        <p>
          Diese Bedingungen gelten, wenn Sie CITYWALK aufrufen oder nutzen. Für Käufe oder Konten, die über Apple, Google, einen Zahlungsanbieter oder eine andere Plattform laufen, können zusätzlich deren Bedingungen gelten.
        </p>
      </section>

      <section>
        <h2>2. Was CITYWALK bietet</h2>
        <p>
          CITYWALK hilft Ihnen, Orte zu entdecken, Stadtspaziergänge zu planen und ihnen zu folgen, Inhalte zu Städten abzurufen und, soweit verfügbar, einem KI-Guide Fragen zu stellen. Welche Funktionen verfügbar sind, hängt von Stadt, Gerät, Sprache, Verbindung und Versionsstand ab.
        </p>
        <p>
          Der Dienst ist für Freizeit und Information gedacht. Er ist kein Notdienst, kein professioneller Sicherheitsdienst und keine garantierte Schritt-für-Schritt-Navigation.
        </p>
      </section>

      <section>
        <h2>3. Konten</h2>
        <p>
          Einige Funktionen können Sie ohne Konto nutzen. Um bestimmte Daten zu speichern oder abzugleichen oder auf Käufe zuzugreifen, die mit einem Konto verknüpft sind, kann eine Anmeldung nötig sein. Sie müssen richtige Kontodaten angeben, Ihre Zugangsdaten schützen und dürfen anderen keinen unbefugten Zugang zu Ihrem Konto geben.
        </p>
        <p>
          Wir dürfen ein Konto einschränken, soweit das vernünftigerweise nötig ist, um Nutzerinnen und Nutzer oder den Dienst zu schützen, Missbrauch zu untersuchen, Gesetze einzuhalten oder auf einen schweren Verstoß gegen diese Bedingungen zu reagieren. Zwingende Rechte auf Benachrichtigung, Abhilfe oder Zugang bleiben bestehen.
        </p>
      </section>

      <section>
        <h2>4. Kostenloser und kostenpflichtiger Zugang</h2>
        <p>
          CITYWALK V1 startet mit Gastzugang zu den unterstützten kostenlosen Funktionen. Später kann CITYWALK in den unterstützten Apps für iOS und Android zeitlich begrenzte Stadtpässe oder wiederkehrende Premium-Abos anbieten, sobald sie freigeschaltet sind. Eine interne Preiseinstellung ist kein öffentliches Angebot. Auf der Website können Sie keine Stadtpässe oder Abos kaufen. Bereits bestätigte Käufe behalten ihre Rechte. Preise, Steuern, Laufzeit und gegebenenfalls Verlängerungsbedingungen werden vor dem Kauf im jeweiligen In-App-Kaufvorgang von Apple oder Google angezeigt.
        </p>
        <p>
          Beginn und Ende des kostenpflichtigen Zugangs richten sich nach dem Produkt, das beim Kauf angezeigt wird. Der Zugang kann davon abhängen, dass der Anbieter den Kauf bestätigt und das Zugangsrecht abgeglichen ist. Mit einem Kauf erwerben Sie kein Eigentum an Software, Inhalten oder Schutzrechten von CITYWALK.
        </p>
      </section>

      <section>
        <h2>5. Abos, Kündigung und Erstattung</h2>
        <p>
          Wenn Sie in der App über Apple oder Google ein Abo kaufen, gelten für Verlängerung, Kündigung und Erstattungen durch den Store die Regeln und Kontoeinstellungen dieses Stores. Zwingende Verbraucherrechte bleiben unberührt. CITYWALK verkauft auf seiner Website keine Stadtpässe oder Abos.
        </p>
        <p>
          Wenn Sie Ihr CITYWALK-Konto löschen, kündigt das kein Store-Abo und führt nicht automatisch zu einer Erstattung. Ein aktives Abo bei Apple oder Google verwalten Sie getrennt im jeweiligen Store-Konto.
        </p>
        <p>
          Diese Bedingungen nehmen Ihnen keine zwingenden Rechte auf Widerruf, Erstattung, Gewährleistung oder andere Verbraucherrechte. Ist eine Plattform für Zahlung oder Erstattung zuständig, müssen Sie die Anfrage gegebenenfalls dort stellen.
        </p>
      </section>

      <section>
        <h2>6. Ask CITYWALK und erzeugte Antworten</h2>
        <p>
          Von KI erzeugte Antworten können unvollständig, veraltet oder falsch sein, auch wenn CITYWALK ausgewählte Quellen nutzt und Antworten damit abgleicht. Verlassen Sie sich nicht allein auf eine KI-Antwort, wenn es um Sicherheit, Recht, Medizin, Barrierefreiheit, Öffnungszeiten, Verkehr oder Notfälle geht.
        </p>
        <p>
          Es können Nutzungsgrenzen gelten. Ist der Guide in Ihrer Version verfügbar, werden die geltenden Grenzen im Produkt angezeigt.
        </p>
      </section>

      <section>
        <h2>7. Gehen, Standort und Routen</h2>
        <p>
          Entfernungen, Gehzeiten, Rückkehrzeiten, Routenvorschläge und Angaben zur Umgebung sind Schätzungen. Straßen, Baustellen, Sperrungen, Wetter, Barrierefreiheit und die Lage vor Ort können sich ändern. Beachten Sie immer Schilder, Verkehrsregeln und Zugangsbeschränkungen und vertrauen Sie Ihrem eigenen Urteil.
        </p>
        <p>
          Sie entscheiden selbst, ob eine Route oder Aktivität für Sie geeignet ist. Benutzen Sie das Gerät beim Gehen nicht, wenn der Blick auf den Bildschirm gefährlich wäre.
        </p>
      </section>

      <section>
        <h2>8. Zulässige Nutzung</h2>
        <p>
          Sie dürfen nicht:
        </p>
        <ul>
          <li>CITYWALK rechtswidrig nutzen oder um anderen zu schaden, sie zu belästigen oder zu täuschen;</li>
          <li>versuchen, Zugangskontrollen, Nutzungsgrenzen, Kaufprüfungen oder Sicherheitsmaßnahmen zu umgehen;</li>
          <li>den Dienst stören, ohne Erlaubnis auf Schwachstellen prüfen, Schadsoftware verbreiten oder missbräuchlichen Datenverkehr automatisieren;</li>
          <li>geschützte Inhalte von CITYWALK über das gesetzlich Erlaubte hinaus kopieren, automatisiert auslesen, weiterverkaufen oder weitergeben; oder</li>
          <li>das Konto oder Zugangsrecht einer anderen Person ohne Erlaubnis nutzen.</li>
        </ul>
      </section>

      <section>
        <h2>9. Geistiges Eigentum</h2>
        <p>
          Software, Marke, eigene Texte, Audio, Grafiken und anderes geschütztes Material von CITYWALK bleiben Eigentum der jeweiligen Rechteinhaber. Nach diesen Bedingungen erhalten Sie ein beschränktes, persönliches, nicht ausschließliches und nicht übertragbares Recht, den Dienst für den vorgesehenen Zweck zu nutzen.
        </p>
      </section>

      <section>
        <h2>10. Verfügbarkeit und Änderungen</h2>
        <p>
          Wir dürfen Funktionen und Inhalte zu Städten warten, verbessern, ergänzen, entfernen oder ersetzen. Eine ununterbrochene Verfügbarkeit sagen wir nicht zu. Bei kostenpflichtigen Diensten nehmen Änderungen Ihnen keine zwingenden Vertrags- oder Verbraucherrechte. Wesentliche Änderungen behandeln wir nach dem geltenden Recht.
        </p>
      </section>

      <section>
        <h2>11. Haftung</h2>
        <p>
          CITYWALK schließt die Haftung nicht aus und beschränkt sie nicht, soweit das gesetzlich verboten ist. Das gilt insbesondere für die zwingende Haftung bei Vorsatz, grober Fahrlässigkeit, Verletzung von Leben, Körper oder Gesundheit und nach zwingendem Produkthaftungsrecht. Weitere Beschränkungen gelten nur, soweit das geltende Recht sie erlaubt.
        </p>
      </section>

      <section>
        <h2>12. Kontolöschung und Datenschutz</h2>
        <p>
          Sie können die Löschung Ihres Kontos in den unterstützten Kontoeinstellungen oder auf der öffentlichen <Link href="/account-deletion">Seite zur Kontolöschung (Englisch)</Link> anfordern. Einzelheiten zur Verarbeitung und Löschung personenbezogener Daten stehen in den <Link href="/datenschutz">Datenschutzhinweisen</Link>.
        </p>
      </section>

      <section>
        <h2>13. Anwendbares Recht</h2>
        <p>
          Es gilt deutsches Recht, soweit das gesetzlich zulässig ist. Wenn Sie Verbraucherin oder Verbraucher sind, bleiben zwingende Schutzvorschriften des Landes unberührt, in dem Sie Ihren gewöhnlichen Aufenthalt haben, soweit sie anwendbar sind.
        </p>
      </section>

      <section>
        <h2>14. Kontakt und Änderungen</h2>
        <p>
          Fragen senden Sie bitte an <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}`}>{CITYWALK_SUPPORT_EMAIL}</a>. Wir können diese Bedingungen anpassen, wenn sich der Dienst oder gesetzliche Vorgaben ändern. Diese Fassung wurde zuletzt am {LEGAL_LAST_UPDATED_DE} aktualisiert.
        </p>
      </section>
    </LegalPage>
  );
}
