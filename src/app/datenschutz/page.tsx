import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";

import { AnalyticsConsentPreferences } from "@/components/AnalyticsConsentControl";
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
    title: "Datenschutz | CITYWALK",
    description: "Wie CITYWALK personenbezogene Daten verarbeitet, wenn Sie Website, App, KI-Guide, Konto und kostenpflichtige Funktionen nutzen.",
    alternates: legalAlternates("privacy", "de"),
    robots: legalRobots(getLegalOperator()),
  };
}

export default async function DatenschutzPage() {
  await connection();
  const operator = getLegalOperator();

  return (
    <LegalPage
      eyebrow="Datenschutz"
      title="Datenschutzhinweise"
      intro="Diese Hinweise erklären, welche personenbezogenen Daten CITYWALK verarbeitet, warum das nötig ist, welche Dienstleister sie erhalten können und welche Wahlmöglichkeiten und Rechte Sie haben."
      operator={operator}
      locale="de"
      page="privacy"
    >
      <section>
        <h2>1. Verantwortlicher</h2>
        <address className="not-italic leading-7 text-slate-700">
          <strong className="text-slate-950">{operator.name}</strong><br />
          CITYWALK{operator.entityType === "individual" ? " (Einzelunternehmen)" : ""}<br />
          {operator.streetAddress}<br />
          {operator.postalCity}<br />
          {operator.country === "Germany" ? "Deutschland" : operator.country}<br />
          E-Mail: <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}`}>{CITYWALK_SUPPORT_EMAIL}</a>
        </address>
      </section>

      <section>
        <h2>2. Welche Daten wir verarbeiten und warum</h2>
        <h3>Konto und Anmeldung</h3>
        <p>
          Wenn Sie ein Konto anlegen, verarbeitet CITYWALK Konto- und Anmeldedaten: zum Beispiel Ihre E-Mail-Adresse, den Anzeigenamen (falls angegeben), den Bestätigungsstatus, Kennungen des Anmeldeanbieters, Sitzungen und Sicherheitstoken. Passwörter speichert das Anmeldesystem nur in geschützter Form, nicht lesbar.
        </p>
        <p>
          Wir nutzen diese Daten, um Ihr Konto anzulegen und zu sichern, Ihre E-Mail-Adresse zu bestätigen, Sie anzumelden, unterstützte Anmeldearten zu verknüpfen und Ihr Passwort zurückzusetzen. Rechtsgrundlage ist vor allem die Erbringung des von Ihnen angeforderten Dienstes (Art. 6 Abs. 1 lit. b DSGVO). Maßnahmen für Sicherheit und gegen Missbrauch können zusätzlich auf unserem berechtigten Interesse beruhen, CITYWALK und seine Nutzerinnen und Nutzer zu schützen (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <h3>Reisedaten und gespeicherte Aktivitäten</h3>
        <p>
          Je nach genutzter Funktion verarbeitet CITYWALK Reisevorlieben, gespeicherte Orte oder Spaziergänge, den Stand eines Spaziergangs, Zugangsrechte für Städte und ähnliche mit dem Konto verknüpfte Daten. Wir verarbeiten sie, um die angeforderten Funktionen zum Planen, Speichern, Personalisieren und für den Zugang bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO).
        </p>
        <h3>Standort</h3>
        <p>
          Funktionen mit Standortbezug fragen die Standortfreigabe des Geräts oder Browsers ab, wenn sie diese brauchen. Aktuelle Koordinaten, Genauigkeit und Zeitpunkt können für Funktionen in der Nähe, für laufende Spaziergänge oder für die Ankunftserkennung verarbeitet werden. Geben Sie den Standort nicht frei, wenn Sie diese Funktionen nicht nutzen möchten. Genaue Start- und Zielkoordinaten gibt Ask CITYWALK bewusst nicht an das Sprachmodell weiter.
        </p>
        <p>
          Der Standort wird verarbeitet, um eine von Ihnen ausdrücklich angeforderte Funktion bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO). Die Freigabe auf dem Gerät und eine eventuell nötige Einwilligung für den Zugriff auf Informationen auf Ihrem Gerät steuern Sie über die Einstellungen der jeweiligen Plattform.
        </p>
        <p>
          Wenn eine Karte angezeigt wird, werden Kartenstile, Kacheln und ähnliche Daten vom eingestellten Kartendienst geladen, derzeit standardmäßig OpenFreeMap. Dabei erhält der Kartendienst technische Verbindungsdaten wie Ihre IP-Adresse und den angeforderten Kartenausschnitt. Wenn Sie eine externe Wegbeschreibung öffnen, wird das gewählte Ziel an Apple Karten oder Google Maps übergeben. Dort gelten die Bedingungen und Datenschutzhinweise des jeweiligen Anbieters.
        </p>
        <h3>Ask CITYWALK / KI-Guide</h3>
        <p>
          Wenn der KI-Guide verfügbar ist und Sie eine Frage stellen, sendet CITYWALK die Frage, einen begrenzten Teil des letzten Gesprächsverlaufs und passende Angaben zu Stadt, Ort, Tour oder Spaziergang an den eingestellten Modellanbieter, derzeit Groq. Außerdem werden Nutzungszähler verarbeitet, um Tageskontingente einzuhalten. Wir verarbeiten diese Daten, um die Frage zu beantworten und die angeforderte KI-Funktion bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO).
        </p>
        <h3>Zahlungen und kostenpflichtiger Zugang</h3>
        <p>
          In der ersten Version der App ist der kostenpflichtige Zugang ausgeschaltet. Wenn eine spätere Version Käufe anbietet und Sie einen Zugang kaufen, kann CITYWALK Angaben zu Produkt, Preis, Bestellung, Zugangsrecht und Abostatus sowie Kennungen des Anbieters verarbeiten, die nötig sind, um den Zugang zu gewähren und abzugleichen. An Käufen in der App können Apple oder Google und für den Abgleich von Zugangsrechten und Abos RevenueCat beteiligt sein. Zahlungskartendaten verarbeitet der jeweilige Zahlungs- oder Store-Anbieter. CITYWALK erhebt sie nicht direkt in der App.
        </p>
        <p>
          Kaufdaten werden verarbeitet, um den Kauf abzuwickeln und den Zugang bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO), um gesetzliche Pflichten zu erfüllen, zum Beispiel in der Buchführung (Art. 6 Abs. 1 lit. c DSGVO), und um Zahlungen und Abgleich zu sichern, soweit unser berechtigtes Interesse gilt (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <h3>E-Mails zum Betrieb</h3>
        <p>
          CITYWALK versendet über Resend E-Mails, die für den Betrieb nötig sind: zur Bestätigung der E-Mail-Adresse, zum Zurücksetzen des Passworts und zur Bestätigung einer Kontolöschung. Dafür erhält der E-Mail-Anbieter die Empfängeradresse und die nötigen Zustelldaten. Diese Nachrichten sind erforderlich, um Ihr Konto bereitzustellen und zu sichern (Art. 6 Abs. 1 lit. b DSGVO) und, soweit zutreffend, um Konten zu schützen (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <h3>Support und Rückmeldungen</h3>
        <p>
          Wenn Sie den Support anschreiben, verarbeitet der Anbieter des Postfachs die Nachricht, die Kontaktdaten und die Anhänge, die Sie senden, damit wir Ihre Anfrage bearbeiten können. Rückmeldungen zu Spaziergängen in der App werden in der geprüften Version nur auf Ihrem Gerät gespeichert. Bitte senden Sie keine besonders sensiblen persönlichen Daten in Support-Nachrichten oder KI-Fragen.
        </p>
        <h3>Technische Daten und Sicherheit</h3>
        <p>
          Anfragen können technische Angaben enthalten, zum Beispiel IP-Adresse, Kopfzeilen der Anfrage, Zeitpunkte sowie Fehler- und Sicherheitssignale. CITYWALK nutzt sie für Auslieferung, Begrenzung der Anfragen, Fehlersuche, Schutz vor Betrug und Missbrauch und die Sicherheit des Dienstes. Rechtsgrundlage ist unser berechtigtes Interesse an einem zuverlässigen und sicheren Dienst (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <h3>Hörseiten und Gesamtzahlen für Partner</h3>
        <p>
          Orte eines Partners, zum Beispiel eines Museums, können einen QR-Code haben, der eine Hörseite oder die CITYWALK-App öffnet. Für diese Orte erhöht CITYWALK eine monatliche Gesamtzahl um eins, wenn ein QR-Code geöffnet wird, wenn ein Audioguide startet und wenn er bis zum Ende abgespielt wird. Die Gesamtzahl enthält nur Partner, Ort, Monat, Sprache, Ereignis und Anzahl. Sie enthält kein Konto, keine Besucherkennung, keine IP-Adresse, kein Gerät und keinen Standort und lässt sich nicht auf Sie zurückführen. Der Partner sieht nur diese Gesamtzahlen.
        </p>
        <p>
          Zum Schutz vor Missbrauch wandelt der Server die IP-Adresse jeder Zählanfrage in einen mit einem Schlüssel gebildeten Hashwert um und speichert diesen mit dem Zeitpunkt, getrennt von den Gesamtzahlen. Einträge, die älter als 48 Stunden sind, werden beim nächsten Lauf des Missbrauchsschutzes gelöscht. Die Hörseite selbst setzt keine Cookies und speichert nichts auf Ihrem Gerät. Diese Gesamtzahlen sind von der optionalen Analyse in Abschnitt 4 getrennt und hängen nicht von Ihrer Wahl dort ab. Rechtsgrundlage ist unser berechtigtes Interesse und das des Partners, zu wissen, wie oft ein Audioguide genutzt wird, und Missbrauch zu verhindern (Art. 6 Abs. 1 lit. f DSGVO). Sie können widersprechen, indem Sie uns unter der oben genannten Adresse kontaktieren.
        </p>
      </section>

      <section>
        <h2>3. Dienstleister und Empfänger</h2>
        <p>
          Wir geben personenbezogene Daten nur weiter, soweit es nötig ist, um eine angeforderte Funktion bereitzustellen, den Dienst zu sichern, einen Kauf abzuwickeln oder eine gesetzliche Pflicht zu erfüllen. Derzeit sind das folgende Kategorien und Anbieter:
        </p>
        <ul>
          <li>Anbieter für Hosting, Auslieferung von Inhalten, Sicherheit und Infrastruktur, darunter Cloudflare, soweit CITYWALK dort betrieben wird;</li>
          <li>Neon für die PostgreSQL-Datenbank im Live-Betrieb und IONOS für das Support-Postfach;</li>
          <li>Groq für die Modellverarbeitung von Ask CITYWALK;</li>
          <li>Resend für E-Mails zum Konto;</li>
          <li>PostHog für optionale Produkt- und Marketinganalyse, soweit eingerichtet;</li>
          <li>RevenueCat sowie Apple und/oder Google für Käufe und Zugangsrechte in der App, soweit zutreffend; und</li>
          <li>Google und Apple, wenn Sie deren unterstützte Anmeldung wählen.</li>
        </ul>
        <p>
          Einige Anbieter können Daten außerhalb des Europäischen Wirtschaftsraums verarbeiten. Soweit erforderlich, stützt sich CITYWALK auf einen anwendbaren Übermittlungsmechanismus und Schutzmaßnahmen des Anbieters. Die genaue Lage hängt vom jeweiligen Anbieter und der jeweils genutzten Einstellung ab.
        </p>
      </section>

      <section>
        <h2>4. Speicherung auf Ihrem Gerät und Analyse</h2>
        <p>
          CITYWALK nutzt den Speicher Ihres Geräts oder Browsers, soweit das für angeforderte Funktionen nötig ist, zum Beispiel für Anmeldung und Sitzung, Reisevorlieben und gespeicherte oder laufende Spaziergänge. Für die pseudonyme Web-Analyse erzeugt CITYWALK eine zufällige Besucherkennung im lokalen Speicher für bis zu 180 Tage und eine zufällige Sitzungskennung des Browsers für bis zu 24 Stunden. Diese Kennungen werden nicht aus Ihrer E-Mail-Adresse, Ihrer IP-Adresse, einem Browser-Fingerabdruck oder GPS-Koordinaten abgeleitet.
        </p>
        <p>
          Beim Wechsel von einer Marketingseite in die App kann die App die Herkunft einer Kampagne speichern, zum Beispiel Quelle, Medium, Kampagne, Inhalt, Seitenvariante und Stadt. Für diesen Speicher in der App ist derzeit kein automatisches Ablaufdatum festgelegt.
        </p>
        <p>
          Wenn Projektschlüssel und Adresse von PostHog eingerichtet sind, kann CITYWALK Produkt- und Marketinganalysen erfassen. Im Web können das Ereignisse sein wie Aufrufe von Städten oder Orten, Aufrufe veröffentlichter Marketingseiten und Klicks auf deren Schaltflächen, zusammen mit pseudonymen Besucher- und Sitzungskennungen und der zugehörigen Stadt oder Kampagne. Fehler im Browser werden ebenfalls erfasst. Die automatische Erfassung von Interaktionen, Seitenaufrufen und dem Verlassen von Seiten sowie Sitzungsaufzeichnungen sind ausgeschaltet. Ein Spaziergang in der App, der über eine Marketingkampagne begonnen hat, kann außerdem <code>walk_started</code> und <code>walk_completed</code> mit Stadt und Kampagne an einen eigenen Analyse-Endpunkt von CITYWALK senden. Dieser kann die geprüften Angaben mit einer festen, für alle gleichen Kennung an PostHog weiterleiten. Die geprüften Ereignisse enthalten absichtlich keine Breiten- und Längengrade, GPS-Verläufe, E-Mail-Adressen von Konten, CITYWALK-Nutzerkennungen oder Anmeldetoken.
        </p>
        <p>
          Die optionale Analyse im Browser ist ausgeschaltet, bis Sie zustimmen: Vorher startet CITYWALK das PostHog-SDK nicht, erzeugt dafür keine pseudonymen Besucher- oder Sitzungskennungen und erfasst diese Ereignisse nicht. Sie können unten ablehnen oder Ihre Wahl später widerrufen. Auch die Marketinganalyse in der App ist ausgeschaltet, bis Sie zustimmen: Die App speichert keine Kampagnenherkunft und sendet kein <code>walk_started</code> oder <code>walk_completed</code>, solange Sie die Analyse nicht in der App im Bereich „Rechtliches &amp; Support“ ausdrücklich erlauben. Wenn Sie in der App ablehnen, auch nach einer früheren Zustimmung, wird die gespeicherte Kampagnenherkunft gelöscht und die weitere Erfassung beendet. Die Wahl im Browser und in der App wird jeweils nur dort gespeichert und nicht automatisch übertragen. Wie lange PostHog Ereignisse aufbewahrt, hängt von der endgültigen Einstellung des PostHog-Projekts ab. CITYWALK nutzt PostHog nicht für Werbetracking.
        </p>
        <p>
          Die optionale Analyse beruht auf Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Ein Widerruf ändert nichts daran, dass die Verarbeitung bis zum Widerruf rechtmäßig war.
        </p>
        <AnalyticsConsentPreferences locale="de" />
      </section>

      <section>
        <h2>5. Wie lange Daten gespeichert werden</h2>
        <p>
          Konto- und Reisedaten speichern wir, solange Ihr Konto besteht und Sie die Funktionen nutzen. Viele Daten auf dem Gerät, etwa zu Spaziergängen, Vorlieben und Gesprächen, haben in der aktuellen App kein automatisches Ablaufdatum. Sie bleiben, bis Sie sie über die passende Funktion oder durch lokales Aufräumen entfernen. Läuft eine Sitzung oder ein Bestätigungstoken ab, kann es nicht mehr benutzt werden. Das bedeutet nicht, dass der Datenbankeintrag sofort gelöscht wird.
        </p>
        <p>
          Wird ein löschbares Konto gelöscht, entfernen wir die zugehörigen Anmelde- und Reisedaten auf dem Server. Datensätze zum Abgleich von Store-Käufen oder Abos können getrennt vom gelöschten Konto erhalten bleiben, wenn sie für Buchführung, Abgleich oder andere rechtliche Zwecke aufbewahrt werden müssen. Die Löschung stößt auch die unterstützte Löschung von Kundendaten und Token bei eingerichteten Anbietern an. Eine auf der Website gestartete Löschung kann keine Daten entfernen, die nur auf einem Gerät liegen, das offline oder nicht mehr mit dem Konto verbunden ist.
        </p>
      </section>

      <section>
        <h2>6. Konto löschen</h2>
        <p>
          Sie können die Löschung in den Kontoeinstellungen von CITYWALK oder auf der öffentlichen <Link href="/account-deletion">Seite zur Kontolöschung (Englisch)</Link> anfordern. Die Kontolöschung kündigt kein Abo bei Apple oder Google und löst keine Erstattung durch den Store aus.
        </p>
      </section>

      <section>
        <h2>7. Ihre Rechte nach der DSGVO</h2>
        <p>
          Unter den gesetzlichen Voraussetzungen haben Sie insbesondere das Recht,
        </p>
        <ul>
          <li>Auskunft über Ihre personenbezogenen Daten und deren Verarbeitung zu erhalten;</li>
          <li>unrichtige oder unvollständige Daten berichtigen zu lassen;</li>
          <li>Daten löschen oder ihre Verarbeitung einschränken zu lassen;</li>
          <li>Daten übertragen zu bekommen, soweit die gesetzlichen Voraussetzungen erfüllt sind;</li>
          <li>der Verarbeitung auf Grundlage berechtigter Interessen zu widersprechen; und</li>
          <li>eine Einwilligung mit Wirkung für die Zukunft zu widerrufen.</li>
        </ul>
        <p>
          Wenn Sie in der CITYWALK-App angemeldet sind, können Sie in den Kontoeinstellungen die auf dem Server gespeicherten Kontodaten als maschinenlesbare JSON-Datei exportieren. Nicht enthalten sind Passwort-Hashes, OAuth- und Sitzungstoken, interne Sicherheits- und Prüfdaten sowie Reisedaten, die nur auf Ihrem Gerät liegen und nie hochgeladen wurden.
        </p>
        <p>
          Für ein Konto sind die Kontodaten erforderlich. Gastfunktionen können Sie ohne Konto nutzen. Die optionale Analyse können Sie ablehnen, ohne die Grundfunktionen zu verlieren. Der geprüfte KI-Guide trifft keine Entscheidungen, die Ihnen gegenüber rechtliche oder ähnlich erhebliche Wirkung haben.
        </p>
        <p>
          Sie haben außerdem das Recht, sich bei einer zuständigen Datenschutzaufsichtsbehörde zu beschweren. Wenn Sie Auskunft über den Export hinaus wünschen, ein anderes Recht ausüben möchten oder eine Frage haben, schreiben Sie an <a href={`mailto:${CITYWALK_SUPPORT_EMAIL}`}>{CITYWALK_SUPPORT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>8. Änderungen dieser Hinweise</h2>
        <p>
          Wir aktualisieren diese Hinweise, wenn sich Funktionen, Anbieter oder gesetzliche Vorgaben wesentlich ändern. Diese Fassung wurde zuletzt am {LEGAL_LAST_UPDATED_DE} aktualisiert.
        </p>
      </section>
    </LegalPage>
  );
}
