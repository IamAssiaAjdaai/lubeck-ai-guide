# MKT-UX-IMPLEMENT-01 — lokale Abnahme

Datum: 23.10.2026. Branch `codex/mkt-creative-01-foundation`, HEAD unverändert `4810ce7986bed93dc8b37ce83c299cb66650db2f`. **Lokale Implementierung zur Owner-Abnahme bereit. Keine Freigabe für Veröffentlichung oder bezahlten Pilot.**

## Tatsächlich implementiert

| Bereich | Ergebnis | Nachweis |
|---|---|---|
| Übersicht | PASS | Startaktion, eigene Medien/Entwürfe, Fortsetzung des zuletzt bearbeiteten gespeicherten Entwurfs; neue Nutzer gehen ins bestehende Unternehmens-Onboarding |
| Ziel & Kanal | PASS mit v1-Grenze | Drei Schritte, vier sichtbare Ziele, drei Kanäle, gespeicherte Zielgruppe und Projektwahl im Kopfbereich |
| Informationen prüfen | PASS, konservativ | Bestätigte Fakten, eigenständige Themenkategorien und explizite Quellen-/Themenbestätigung; konkrete Ergänzungsfragen vor jedem Versuch |
| Unzureichende Fakten | PASS | Direkter HTTP-Aufruf mit einem Fakt abgewiesen; identische Nutzungsdaten vorher/nachher; kein Provider, keine Reservierung |
| Post-Editor | PASS | Drei Tastatur-Tabs, ein geöffneter Beitrag; ungespeicherte Änderungen bleiben beim Tabwechsel erhalten; neue gespeicherte Versionen erhalten neue Freigaben |
| Text-only | PASS | Drei einzelne Freigaben ohne Upload/Bildgenerierung; ZIP mit drei Texten und Aktionsplan; vorhandener Zwischenablageexport bleibt als Zusatzoption |
| Optionale Bilder | PASS | Freigegebene eigene Quellen oder geprüfte/angehängte Mocks; Bildentfernung; bestehende Upload-, Quellen- und Brand-Kit-Werkzeuge integriert |
| Gemeinsame Freigabe/Export | PASS | Serverbindende Freigabe des exakten Pack-/Kontext-/Bildstands; Bilder werden unter denselben Projekt-/Organisationssperren validiert und gelesen, aus denen die Exportbytes stammen |
| Änderung/Ablauf | PASS | Neue Textversion entwertet alte Freigabe sofort. Veraltete Serverantworten sind durch die explizite Versionsnummer auch im Client unwirksam. Abgelaufenes/verändertes Bild blockiert Kampagne, nicht bereits freigegebene Texte |
| Bildwiederverwendung | PASS | Gültige unveränderte Pixel können für neue Textversion neu gebunden/geprüft werden. Keine neue Generierung, kein neuer Versuch, keine neue Ablaufzeit. Neue Creative-Historie, alte Snapshots bleiben erhalten |
| Meine Inhalte | PASS | Eigene Kampagnen, Kanal, Änderungsdatum, berechnete Zustände; unvollständige Erstellungsentwürfe bleiben separat fortsetzbar |
| Marke, Medien, Nutzung | PASS | Echte UI für Upload, Metadaten, Rechte/Quelle, Brand Kit und Kontingent durchlaufen; bestehende Privacy-/Löschwerkzeuge bleiben zugänglich |
| Responsive/Accessibility | PASS automatisiert | 1440/768/390/375px; keine horizontale Überbreite; Text vor Bild mobil; Prüfaktion oberhalb mobiler Navigation; Tastatur-Tabs und automatisierte axe-Prüfungen ohne Verstöße |
| Green-B-Landing | PASS | Vollständige 1440×10347px-Aufnahme pixelidentisch: **0 / 14.899.680 Pixel abweichend**. Landing-/Brand-Dateien unverändert |
| Redaktionelle Qualität / SME-Zeit | BLOCKED / nicht gemessen | Keine unabhängigen menschlichen Scores oder Zeiten erfunden; bestehender v1-Text bleibt templatebasiert |
| Live-Provider / Release | BLOCKED, ausdrücklich nicht autorisiert | Kein Live-Aufruf, kein Spend, keine produktive Integration oder Veröffentlichung |

## Architektur und Sicherheitsgrenzen

Die vier eingefrorenen v1-Dateien `pack.contract.ts`, `pack.prompt.ts`, `pack.provider.ts` und `packs.ts` entsprechen weiterhin exakt ihren historischen Fingerprints. Experimentelles v2 und dessen Qualitätsnachweise bleiben unverändert.

Die lokale Erweiterung liegt in `WorkspacePackService`, `WorkspaceService` und `sufficiency.ts`. Sie wird im API-Konfigurationsobjekt nur mit `MARKETING_WORKSPACE_UX_ENABLED=true` **und** Demo-Modus aktiv. Der bestehende Creative-Local-Runner aktiviert diese lokale UX; andere Serverkonfigurationen bleiben default-off. Die Frontend-Version benötigt diese lokale API-Fähigkeit; dies ist kein freigegebener Produktions-Rollout.

Der neue Zulassungsadapter prüft autorisierte aktuelle Fakten unter Projektsperre, drei unterschiedliche Kategorien und eine an Revision/Ziel/Kanal/Zielgruppe gebundene menschliche Themenbestätigung. Erst danach ruft er den unveränderten v1-Service. Dessen eigene gesperrte Revisionsprüfung weist zwischenzeitliche Quellenänderungen vor der Quotenreservierung zurück. Der deterministische Provider bekommt die drei ausgewählten Grundlagen in fester Reihenfolge; seine Ausgabe wird zusätzlich auf drei verschiedene unterstützte Themen geprüft. Es wird kein v2-Code in den Laufzeitpfad übernommen.

Die Themenprüfung ist **keine semantische Wahrheitsgarantie**. Konservative Wortregeln können Informationen ablehnen oder Widersprüche übersehen. Der aktive Pfad kombiniert diese Regeln mit der expliziten menschlichen Prüfung. Reglementierte oder erkannte riskante Ausgangsaussagen bleiben gesperrt; eine Spezialisten-Freigabe wird hier nicht erfunden. Eine freie Auswahl von drei IDs genügt nicht.

„Aktion bewerben“ ist ein separat erfasster Workspace-Wunsch, wird im eingefrorenen v1-Generator aber auf `sichtbarkeit` abgebildet. Es gibt keine neue Aktions-/Angebots-Textengine. Dies ist eine **funktionale Grenze zur Owner-Abnahme**, keine behauptete vollständige Goal-Fit- oder Copy-Qualität.

Die additive Migration `0006_workspace.sql` wurde ausschließlich auf isolierten lokalen Marketing-Datenbanken ausgeführt. Sie ergänzt Erstellungsentwürfe und exakte Beitragsfreigaben. Keine bestehende v1/v2-Tabelle wird ersetzt. Unternehmens-, Pack-, Brand-Kit-, Medien- und Kosten-Systeme werden wiederverwendet.

Text-only-Export braucht keine Bildprüfung. Hat ein zuvor gemeinsam geprüfter Beitrag ein inzwischen nicht verfügbares Bild, bleibt seine unveränderte gespeicherte Textfreigabe für Text-only gültig. Kampagnenexport prüft die Bildbindung und tatsächlichen privaten Bytes erneut. Exportdateien enthalten Texte, Kanal, Marketingaktivitäten und nötige Mock-/Quellenhinweise; keine internen Reviewer-IDs, Schlüssel, Speicherpfade oder vollständigen Kontext-Snapshots. Tatsächliche ZIP-Dateien wurden mit einem unabhängigen ZIP-Leser auf CRC, drei Textdateien, Pfade und Bildoptionalität geprüft.

Neue Erstellungsentwürfe werden lokal nach 30 Tagen beim nächsten Zugriff bereinigt. Creative-Erasure entfernt auch neue bildbezogene Beitragsfreigaben; bestehende Pack-Inhalte bleiben erhalten. Textfreigaben bleiben am Pack als interne Versionsnachweise. Eine allgemeine kommerzielle Kontolösch-/Aufbewahrungspolitik ist weiterhin nicht zertifiziert oder freigegeben.

## Verifikation und Reproduktion

Maschinenlesbare Ergebnisse: `TEST-RESULTS.json`, `BROWSER-RESULTS.json`, `LANDING-COMPARISON.json`, `PRESERVATION-RESULTS.json`. Unabhängig geprüfte Downloads: `exports/text-only.zip`, `exports/campaign-with-mock.zip`.

- Vollständiger Unit-Lauf: **1.704 bestanden, 237 übersprungen**, 248 Testdateien bestanden / 26 übersprungen. Die übersprungenen Datenbanktests sind kein PASS-Nachweis.
- Vollständige Marketing-/Creative-Suite mit PostgreSQL: **289 bestanden, 0 übersprungen**, 18 Dateien. Darunter **88 tatsächlich ausgeführte Datenbank-/Integrationsfälle** und 7 neue Workspace-Integrationsfälle.
- Neue reine Unit-Prüfungen: 8 Themen-/Quellen-Gatefälle und 6 Archivfälle. Die weiteren 1.690 bestandenen Unit-Fälle stammen aus bestehenden Dateien; dies ist eine Dateiaufteilung, kein separat vor dem Umbau gemessener Basislauf.
- TypeScript: PASS (`tsc --noEmit --incremental false`).
- Lint: PASS mit **0 Fehlern / 11 Warnungen**. Drei Warnungen betreffen native `<img>`-Elemente im Vite-Workspace; übrige Warnungen liegen in bestehenden, hier unveränderten Dateien. Keine React-Hook-Fehler.
- Marketing-Build: PASS (`vite build --config apps/marketing-saas/vite.config.ts`).
- Repository-Build: PASS mit dokumentiertem `--webpack`, synthetischem Build-only-Auth-Secret, Loopback-Auth-URL und unerreichbarer Dummy-DB. Standard-Turbopack bleibt durch den vorhandenen externen `node_modules`-Symlink blockiert; keine CITYWALK-Konfiguration dafür geändert.
- Bestehende lokale Migrationen und Konsistenzprüfung: PASS, jetzt 7 Marketing-Migrationen. CITYWALK-Drizzle-Generierung/-Migration/-Verifikation wurden wegen Scope und Infrastrukturgrenze nicht ausgeführt.
- `git diff --check`: PASS; Index leer.
- Browser: **94 bestandene Checks**, tatsächliches installiertes Chrome, ausschließlich Loopback erlaubt; Screenshots und axe-Ergebnisse für alle vier Breiten. Ein zusätzlicher Fault-Test liefert absichtlich eine alte Freigabeantwort: aktueller Download muss gesperrt bleiben.

Reproduktionsbefehle aus diesem Worktree:

```bash
npm run test:run
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm run lint
node node_modules/vite/bin/vite.js build --config apps/marketing-saas/vite.config.ts
node scripts/marketing-workspace-ux-browser.mjs
```

Die PostgreSQL-Suite benötigt die bereits vorbereitete **isolierte** lokale QA-Konfiguration. Auf diesem Mac startet `node /private/tmp/mkt-ux-implement-01/run-integration.mjs` eine temporäre reine Loopback-Brücke und die komplette Marketing-/Creative-Suite. Keine produktive DB-URL einsetzen. Auth-/DB-Zugangsdaten und Rohlogs bleiben ausschließlich privat; `TEST-RESULTS.json` enthält dafür Prüfsummen. Keine privaten Helfer oder Rohlogs sind Teil der distributierbaren QA-Evidenz.

## Vorher / nachher und Erhalt

Vorher: durchgehende Pack-/Plan-/Creative-Oberfläche mit getrennter Text- und Bildprüfung. Nachher: Übersicht → Ziel/Kanal → fehlende Fakten oder geprüfte Themen → ein Post-Editor mit optionalem Bild → drei Freigaben → Text- oder Kampagnen-ZIP. Hooks, 7-Tage-Aktivitäten, Versionen und Quellen liegen in ergänzenden Details. Kundenseitige Modell-/Hash-/QA-Diagnostik ist aus dem Hauptweg entfernt oder hinter Details zugänglich.

Vorher-Belege: `before/creative-result-1440.png`, `before/review-actions-375.png` sind byteidentische Kopien der bereits öffentlichen synthetischen 04C-Evidenz. Nachher: `screenshots/overview-*`, `create-goal-*`, `insufficient-facts-*`, `review-text-only-*`, `review-with-image-*`, `brand-media-*`. Zusätzlich echte `*-viewport-*`-Bilder; Vollseitenbilder können fixed Navigation am ursprünglichen Viewport-Rand zeigen und ersetzen keine Überlappungsprüfung.

Vor Änderungen wurden **492** bestehende Dateien gehasht und privat archiviert. Alle bleiben vorhanden: **483 byteidentisch**, **9 autorisiert weiterentwickelte Quelldateien** mit gesichertem Vorher-Stand. Sämtliche historischen QA-Dateien sind unverändert. Zusätzlich unverändert geprüft: **117 geschützte Human-Review-Dateien und 115 dirty Human-Dateien** im separaten Worktree. Keine Scores, Identitäten oder Koordinatorunterlagen bearbeitet oder in neue Bundles kopiert.

Exakte neuen Änderungen und SHA-256: `CHANGED-FILES.json` / `CHANGED-FILES.md`. Der alte 04C-Commitplan bleibt als historische Evidenz erhalten; seine Quellhashes sind nach dieser autorisierten Weiterentwicklung kein gültiges Staging-Manifest mehr. Ein späterer Commitplan braucht eine erneute Owner-Freigabe. Der vorhandene lokale Runner bleibt ein lokales Hilfsmittel und ist kein automatisch freigegebener Commitkandidat; seine historische lokale DB-Konfiguration wird nicht in QA-Pakete kopiert. Nichts wurde gestagt, committed, gepusht, gemergt oder deployt.

## Owner-Abnahme und verbleibende Grenzen

Die Dienste laufen weiter auf **http://127.0.0.1:3168/**. `OWNER-TEST.md` enthält den vollständigen Klickweg, private Zugangsdaten-Datei und Start-/Stoppbefehle.

Offen bleiben: visuelle Owner-Abnahme, unabhängige deutsche Copy-/SME-Usability-Prüfung, echte semantische Qualität über Wortregeln hinaus, volle Aktionsziel-Unterstützung außerhalb des v1-Alias, kommerzielle Retention-/Release-Freigabe und jede zukünftige Live-Anbieterintegration. Keine menschlichen Qualitätswerte oder Zeitergebnisse wurden erzeugt.

**Entscheidung: PASS für lokale Implementierungsprüfung; Owner-Designabnahme ausstehend. Live-KI, öffentlicher/bezahlt angebotener Pilot, Commit/Push/Merge/Deployment weiterhin NO-GO.**
