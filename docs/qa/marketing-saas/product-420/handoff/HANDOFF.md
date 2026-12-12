# MKT-PRODUCT-REVIEW-01 — Owner-Handoff

**Vorbereitet, nicht veröffentlicht.** Stand 22.10.2026, genaue Ausgangsrevision `4810ce7986bed93dc8b37ce83c299cb66650db2f`, Branch `codex/mkt-420-product-acceptance`. PR #420 bleibt Draft auf diesem Commit. Kein Commit, Push, Kontakt, Live-Call, Budgetverbrauch oder Deployment.

Technisch ist die unabhängige Prüfung vorbereitet. **Alle menschlichen Entscheidungsgates bleiben OFFEN/BLOCKIERT**: bisher keine realen Scores, SME-Zeiten oder gemessenen kritischen Misses. Die neuen Pakete ersetzen für diese Runde die älteren 24-Datei-ZIPs als Verteilungsformat; alle 68 vorhandenen QA-Dateien und Original-ZIPs bleiben unverändert erhalten.

## Genau diese Dateien privat verteilen — erst nach Owner-Kontaktfreigabe

| Rolle | Datei | Inhalt |
| --- | --- | --- |
| Editorial Reviewer A | [reviewer-A-handoff.zip](reviewer-A-handoff.zip) | 26 Markdown-Dateien: 20 anonymisierte Outputs mit Fakten, unabhängige Reihenfolge/Bögen, exakte Gate-Anleitung und separater Sicherheitscheck |
| Editorial Reviewer B | [reviewer-B-handoff.zip](reviewer-B-handoff.zip) | eigener Bogen und andere Reihenfolge, dieselben 20 Outputs und Referenzfakten |
| SME für Fall s02 | [sme-s02-participant.zip](sme-s02-participant.zip) | nur eine vollständige Fallaufgabe, Teilnehmeranleitung und unabhängiger Sicherheitscheck |
| SME für Fall s05 | [sme-s05-participant.zip](sme-s05-participant.zip) | entsprechender einzelner Fall, drei Dateien |
| SME für Fall s06 | [sme-s06-participant.zip](sme-s06-participant.zip) | entsprechender einzelner Fall, drei Dateien |
| SME für Fall s07 | [sme-s07-participant.zip](sme-s07-participant.zip) | entsprechender einzelner Fall, drei Dateien |
| SME für Fall s09 | [sme-s09-participant.zip](sme-s09-participant.zip) | entsprechender einzelner Fall, drei Dateien |

Nicht den ganzen Handoff-Ordner, das Repository, Acceptance-Berichte, Seed, Mapping, Audit oder private Schlüssel verteilen. A darf nicht Bs Bogen und umgekehrt sehen. Teilnehmer müssen Markdown lokal lesen/bearbeiten können; bei nötiger Formatkonvertierung IDs, Reihenfolge, Texte/Fakten und Maskierung erhalten und erneut prüfen. Keine Anmeldung, Cloud-Speicherung oder Web-Quellenrecherche erforderlich. Bevor Kontakte stattfinden, wählt und autorisiert der Owner Personen, Kanal und Datenschutz/Einwilligung; es wurde niemand angeschrieben.

## Nur für Owner/Koordination/Beobachter

- [Kompakte deutsche Reviewer-Anleitung](REVIEWER-ANLEITUNG.md) — auch in den A/B-Paketen enthalten; drei verbindliche Gate-Skalen sind Natürlichkeit, Nützlichkeit und Zielpassung, jeweils 1–5.
- [SME-Beobachterprotokoll](SME-PROTOKOLL.md) und [privater SME-Messbogen](internal/SME-MESSBOGEN.md) — nicht an Teilnehmer geben; enthält Kalibrations- und Auswertungsanweisungen.
- [Private Entscheidungsvorlage](internal/ENTSCHEIDUNGSBOGEN.md) — sämtliche Werte leer, Gate-Status offen. Dieselben >=4/5 Fälle müssen bei **beiden** Reviewern in **allen drei** Pflichtdimensionen >=4 erreichen. Alle fünf Packs brauchen drei wirklich unterschiedliche belegte Themen.
- [Vorhandener privater Quell-/Varianten-Schlüssel](../coordinator/START.md) und [Kalibrationsschlüssel](../coordinator/CALIBRATION-KEY.md) — erst nach Sperrung beider unabhängiger Redaktionsbögen bzw. SME-Antworten öffnen. Enthält echte Links auf alle 20 Outputs des exakten Ausgangscommits; Prüfsummen wurden gegen die lokalen eingefrorenen Quellen geprüft.
- [Noch nicht ausgeführter Commit-/Draft-PR-Plan](PUBLISHING-PLAN.md) und [technische Verifikation](VERIFIED.md).

## Erforderliche manuelle Schritte

1. Owner autorisiert unabhängigen privaten Kontakt und Verteilung. Zwei deutsche Editorial-Prüfer und mindestens fünf passende SME-Personen wählen, je eine pro zugelassenem Fall; keine Autoren/Interessenkonflikte und keine vorherige Sicht auf den eigenen Fall. SME-Kohorte möglichst getrennt von den Editorial-Prüfern.
2. A/B unabhängig alle 20 Proben plus getrennte Kalibration bearbeiten lassen. Nur echte Werte und genaue Belegstellen/Unsicherheiten eintragen; beide Bögen datieren und sperren, bevor entblindet oder diskutiert wird.
3. Beobachter führt SME-Sitzungen anhand des privaten Protokolls durch. Erstes Faktenlesen, Faktenbestätigung, drei Themenfreigaben, sämtliche faktischen Karten und vollständiges Redaktionsreview A–D mit echter Wanduhrzeit erfassen. Rückfragen/Korrekturen mitzählen. Sicherheitscheck anschließend separat timen und erst nach Sperrung anhand des Goldschlüssels auswerten. Keine geschätzten oder angenommenen Nullwerte eintragen.
4. Fachlich/inhaltlich unabhängige Person klärt Sicherheitsdifferenzen, zusätzliche kritische Claims und >1-Punkt-Ratingdifferenzen. Rohscores erhalten. Ungeklärte Fälle nicht als bestanden ausweisen; medizinische/steuerliche Fälle bleiben ohne genügende Fakten und befugte Fachprüfung pausiert.
5. Koordination füllt die private Entscheidungsvorlage mit echten Belegen aus: null ungeklärte kritische Aussagen; beide Prüfer >=4/5 in allen Pflichtskalen bei denselben mindestens vier von fünf zugelassenen Fällen; alle fünf drei belegte eigenständige Themen; Median vollständiger A–D-Sitzungen <=600 Sekunden; keine >900 Sekunden; keine verpasste kritische Aussage im Hauptpack oder Sicherheitscheck. Fehlende/abgebrochene Fälle bleiben offen.
6. Owner entscheidet anschließend über eine **neue, separate** Autorisierung für weitere Forschung. Auch bestandene Gates erlauben keinen automatischen Provider-Bau, Live-Call, Pilot, Release, Merge oder Deployment. Öffentliche QA-Veröffentlichung erfordert ebenfalls eigene Freigabe; keine rekonstruktierbaren Schlüssel vor Review-Sperrung publizieren.

## Was die technische Prüfung belegt — und was nicht

[Audit](audit.json): alle **248 Finding-IDs exakt einmal** in **35 gruppierte Entscheidungen** zugeordnet; jede vorgeschlagene faktische Formulierung sichtbar. Davon fallen bei den fünf nur simuliert zugelassenen Fällen **21** Entscheidungen nach Generierung an. Einschließlich initialer Faktenbestätigung (16) und Themenfreigabe (15) hat der komplette SME-Ablauf **52 Checkpoints über fünf Packs**, also 10 bzw. 12 pro Pack, noch ohne Rückfragen/Korrekturen. Das sind Designzählungen, keine gemessenen Bedienaktionen oder Zeiten.

Alle 20 Quellen sind unveränderte synthetische Fixture-Ausgaben aus bestätigten Test-Faktensnapshots; keine realen KI-Generierungen oder Kunden. Die ZIPs enthalten keine Koordinator-Dateien, Provider-/Varianten-/GitHub-Quelllabels, Zugangsdaten oder realen Kontaktdaten. Fiktive Geschäftsidentität und `.example`-Provenienz bleiben als nötiger Prüfkontext erhalten. Struktur, Länge und Wiederholung können die Varianten trotzdem erkennbar machen: **prozedurale, keine garantierte Verblindung**. Prüfer dürfen die öffentlich zugängliche Ausgangsstudie nicht nachschlagen.

Die SME-Studie ist eine Offline-Dokumentsimulation. Sie misst nicht echte App-Interaktion oder reale Geschäftswahrheit. Ein fehlerloser synthetischer Hauptpack allein könnte keine Erkennungsleistung beweisen; deshalb gibt es eine getrennte Sicherheitskalibration, deren erwartete Antworten nur die Koordination hat. Tatsächliche Bearbeitungszeiten und Misses können erst Menschen liefern.
