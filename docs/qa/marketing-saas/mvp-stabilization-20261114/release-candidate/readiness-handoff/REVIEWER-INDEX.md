# Wirkfaden · Versand und Auswertung

| Empfänger | Anhang | Einladung | Rückgabe |
| --- | --- | --- | --- |
| Unabhängige deutschsprachige Redaktion | [Redaktionspaket](../WIRKFADEN-REDAKTION.zip) | [Text für Redaktion](EINLADUNG-REDAKTION.md) | ERGEBNIS-REDAKTION.csv |
| KMU-Inhaberin, KMU-Inhaber oder qualifizierte Vertretung | [KMU-Paket](../WIRKFADEN-KMU.zip) | [Text für KMU](EINLADUNG-KMU.md) | ERGEBNIS-KMU.csv |

Versende beide Einladungen einzeln. Die beiden Personen beginnen jeweils mit START.md. Sende den passenden Anhang und die unten erklärte Feldkonvention. Halte die Zuordnung der Kürzel und die zurückgesandten Dateien in einem privaten Ordner außerhalb des Repositorys. Frühere KI-Bewertungen bleiben getrennt. Bis beide Prüfungen vorliegen, lautet der Status **PENDING**.

## Feldkonvention für die Rückgabe

Kürzel, Rolle und Datum (JJJJ-MM-TT) stehen auf jeder verwendeten Zeile. Verwende dieselben Spalten und Fallkennungen wie in der Vorlage, UTF-8 und Kommas als Trennzeichen. Für WF01–WF03 füllt die Redaktion auf den Beitragszeilen die sieben Punktwerte, Kritisch-Zahl und Entscheidung PASS, REVISE oder FAIL aus. Auf der Packzeile stehen Entscheidung und `drei_distinkte_themen` mit Ja oder Nein. Die KMU-Prüfung erfasst Nutzen, Kontexttreue, Planverständlichkeit, aktive Minuten und Sekunden, die drei Korrekturzahlen und Abschlussstatus je Pack. ZIP-Bewertung nur in WF01. Schreibe bei einer Ablehnung den Grund auf. Für beide Rollen hat WF04 Entscheidung PASS, REVISE oder FAIL und einen kurzen Befund statt Textpunktwerten. Null ist die Zahl für keine Korrektur oder keinen übersehenen kritischen Befund. Die Koordination gleicht nach separater Abgabe kritische Befunde ab und ergänzt oder bestätigt die Zahl der übersehenen kritischen Aussagen anhand der Originale. Dokumentiere jeden sachlichen Befund mit Stelle und Quelle.

## Automatisierte Auswertung

```sh
python3 validate_scorecards.py /privat/ERGEBNIS-REDAKTION.csv /privat/ERGEBNIS-KMU.csv
```

Die JSON-Ausgabe enthält Werte je Fall, Häufigkeiten pro Merkmal, Zeitmedian und Maximum, fehlende Pflichtfelder sowie Schwellenverletzungen. Rückgabecodes: 0 PASS, 1 FAIL, 2 INVALID, 3 PENDING. Die Auswertung kann Syntax und Schwellen prüfen. Die Koordination prüft eigenständige menschliche Herkunft, tatsächliche Korrekturen, kritische Befunde und Dateiintegrität anhand der Originalbelege. Setze erst danach `--confirmed-independent --integrity-confirmed`. Bewahre Originale und Zusammenfassung getrennt und privat auf.
