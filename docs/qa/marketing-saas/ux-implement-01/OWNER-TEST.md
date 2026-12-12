# Owner-Test — Simple Marketing Workspace

Die tatsächliche lokale Anwendung läuft unter **http://127.0.0.1:3168/**. Anmeldung: **http://127.0.0.1:3168/auth**.

Ein bestätigter synthetischer Zugang samt vorbereitetem Unternehmen, gespeicherten Entwürfen und Testmedien steht ausschließlich in der privaten Datei `/private/tmp/mkt-ux-implement-01/OWNER-LOGIN.txt`. Diese Datei wird nicht ins Repository oder in QA-Exporte kopiert. Der frühere Owner-Demo-Zugang bleibt erhalten.

1. Anmelden. Auf **Übersicht** siehst du **Inhalte erstellen →**, **Meine Entwürfe**, **Meine Medien** und **Zuletzt bearbeitet**.
2. **Weiter bearbeiten →** öffnet den letzten gespeicherten Entwurf. Alternativ **Inhalte erstellen** wählen.
3. Ziel und Kanal wählen, Zielgruppe eintragen, **Weiter →**. Dein Unternehmen wird aus dem Kopfbereich übernommen.
4. Bei **Fast bereit!** die fehlenden Angaben lesen, **Angaben ergänzen →** wählen und im Unternehmensprofil konkrete eigene Angaben speichern. Jede neue Aussage samt Quelle prüfen und ausdrücklich bestätigen. Unveränderte alte Bestätigungen sind nicht automatisch eine Bestätigung des neuen Faktenstands.
5. Für den synthetischen Beispieldurchlauf können folgende drei ausdrücklich fiktive Angaben verwendet werden: „Wir reinigen Büros in Düsseldorf.“ / „Eine Anfrage beginnt bei uns per E-Mail.“ / „Bitte halte vor der Anfrage die Bürofläche und gewünschte Reinigungstage bereit.“ Diese Aussagen sind keine Daten eines echten Unternehmens.
6. In **Informationen prüfen** die drei belegten Themen auf Eigenständigkeit und Nutzen prüfen. Quellen-/Themenbestätigung setzen, dann **Demo-Inhalte vorbereiten →**. Ohne diese Voraussetzungen wird kein Pack reserviert.
7. Unter **Post 1**, **Post 2**, **Post 3** jeweils bearbeiten und **Änderungen speichern**. Tabwechsel erhalten ungespeicherte Texte; Bereichswechsel werden bei ungespeicherten Texten blockiert.
8. Bilder sind optional. Ohne Bild jeweils die Text-/Quellenbestätigung setzen und **Beitrag prüfen & freigeben**. Nach drei Freigaben **Texte herunterladen**: ZIP mit drei Textdateien und ergänzenden Marketingaktivitäten, ohne Bilder.
9. Optional rechts **Bild auswählen**: eine freigegebene eigene Quelle oder einen passenden geprüften Mock wählen. Unter **Mediathek öffnen & Mock-Bild erstellen** bleiben bestehender Upload, Quellenfreigabe, Brand Kit und Mock-Werkzeuge verfügbar. **Bildidee prüfen**, Angaben lesen und bestätigen, **Mock-Bild erstellen**, Bild und gespeicherten Text gemeinsam prüfen und **Prüfen und am Post anhängen**. Dann den geprüften Mock im Bildauswahlfeld wählen und die gemeinsame Beitragsfreigabe erneut erteilen.
10. **Kampagne herunterladen** liefert die drei Textdateien plus ausgewählte, aktuell freigegebene Bilder in Post-Ordnern. Ein veraltetes Bild sperrt diesen Download, nicht den bereits freigegebenen Text-only-Download. Es wird nichts automatisch veröffentlicht.
11. Nach einer Textänderung sind die Freigaben des neuen Pack-Stands offen. Ein weiterhin gültiges Mock kann über **Vorhandenes Bild erneut prüfen** übernommen werden, ohne neue Generierung. Anschließend Bild und neuen Text erneut gemeinsam prüfen. Änderungen an Quellen oder Brand Kit lassen sich damit nicht umgehen; die ursprüngliche Ablaufzeit bleibt erhalten.
12. **Marke & Medien** enthält Unternehmensprofil und private Medienverwaltung. **Meine Inhalte** zeigt Entwürfe und ihren aktuellen Status. **Einstellungen & Plan** erhält Kontingent und Kostenrahmen; kein Billing wird aktiviert.

## Lokale Konten und Betrieb

Für einen neuen Test nur eine synthetische `@example.test`-Adresse verwenden. Nach **Konto erstellen** wird die Bestätigung ausschließlich lokal gespeichert. Zum Öffnen des lokalen Links:

```bash
node /private/tmp/marketing-owner-demo/verify-email.mjs dein-test@example.test
```

Die bestehenden Start-/Stoppbefehle gelten weiter. Die Dienste laufen bereits; nicht doppelt starten.

```bash
# Nur falls der bestehende lokale QA-Container gestoppt ist:
docker start marketing-creative-01-qa
# Nur wenn API/Frontend gestoppt sind:
node /private/tmp/marketing-owner-demo/control.mjs start
# Konsistenz prüfen:
node /private/tmp/marketing-owner-demo/control.mjs verify
# Nur Owner-API und Frontend stoppen, Daten behalten:
node /private/tmp/marketing-owner-demo/control.mjs stop
```

Keine Datenbank zurücksetzen. Der geteilte historische QA-Container darf für diesen Test nicht gelöscht werden. Private Helfer und Zugangsdaten unter `/private/tmp` sind temporäre lokale Betriebsdateien; vor einer Systembereinigung separat erhalten.

## Grenzen

Mock-Text ist der bestehende deterministische v1-Pfad; kein Live-v2-Modell. Die Themenprüfung ist konservativ und kann passende Formulierungen ablehnen oder semantische Probleme übersehen. Deine Quellen- und Themenprüfung bleibt erforderlich. Reglementierte oder durch die Regeln gesperrte Angaben bleiben ohne Fachprüfung blockiert.

„Aktion bewerben“ wird als Workspace-Ziel erfasst; der unveränderte v1-Vertrag verarbeitet dies als Sichtbarkeit. Es entsteht keine neue Angebots-/Aktions-Textengine. Preise, Termine oder Nutzen werden nicht erfunden. Diese Begrenzung gehört zur Owner-Abnahme.

Alle realen Anbieter, Ausgabenfreigaben, externe E-Mail, Videoerzeugung, Billing und öffentliche Freigabe bleiben aus. Lokale Mocks sind wie zuvor ausdrücklich genehmigt. Der alle Bilder sperrende globale Creative-Schalter bleibt nur dafür ausgeschaltet; Live-Anbietergates und Offline-Netzwerkguard bleiben wirksam. Externer bezahlter Pilot: **NO-GO**.
