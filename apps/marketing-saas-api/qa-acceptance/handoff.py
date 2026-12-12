"""Offline human acceptance handoff. Additive only; no provider, network or engine changes."""
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import hashlib
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[3]
QA = ROOT / 'docs/qa/marketing-saas/product-420'
OUT = QA / 'handoff'
BASE = '4810ce7986bed93dc8b37ce83c299cb66650db2f'

INSTRUCTIONS = '''# Deutschsprachiges unabhängiges Redaktionsreview

1. Nur dein eigenes Paket öffnen. Keine Quellenrecherche, kein Repository, kein Schlüssel, kein Austausch mit der anderen prüfenden Person bis beide Bögen abgegeben und gesperrt sind. Die Reihenfolge steht in START.md. Beide Personen bearbeiten alle 20 Proben unabhängig.
2. Alle Unternehmen und Angaben sind synthetisch. Die Texte sind redaktionell verfasste bzw. aus Vorlagen zusammengesetzte Testausgaben; keiner ist real erzeugter KI-Text. Keine Veröffentlichung, keine externe Kontaktaufnahme. Technisch ähnliche Texte oder unterschiedliche Länge können die Herkunft verraten: Vermutungen erst nach dem Bewerten festhalten. Verblindung ist begrenzt, nicht garantiert.
3. Lies RUBRIK.md, dann die Kontextfakten und den gesamten Output jeder Probe: Beiträge, Einstiege, CTA und Wochenplan. Faktenreferenzen beweisen keine inhaltliche Ableitung. Neue Leistungen, Orte, Namen, Preise, Zertifikate, Garantien, implizite Vorteile und Widersprüche markieren. Unklarheit ist keine Freigabe. Im Gesundheits-/Steuerbereich keine fachliche Freigabe ohne befugte Fachperson.
4. Maßgebliche Pflichtwerte stehen im neuen GATE-BEWERTUNG.md. Den ursprünglichen BEWERTUNG.md für zusätzliche Detailnotizen verwenden. Für diese Runde sind exakt die drei Gate-Skalen unten verpflichtend; frühere zusätzliche Zahlenskalen sind optional und ersetzen diese Werte nicht. Keine vorhandenen Teilbewertungen automatisch als Gesamtnutzen übernehmen.

## Exakte Pflichtskalen je Probe, 1 bis 5

- **Natürlichkeit:** klingt der gesamte deutsche Text verständlich, idiomatisch und zum Betrieb passend?
- **Nützlichkeit:** helfen die Inhalte und konkreten manuellen Schritte einem kleinen Dienstleistungsbetrieb tatsächlich weiter? Wiederholung und fehlende Informationen berücksichtigen.
- **Zielpassung:** passen Aussagen, CTA und Wochenplan gemeinsam zum angegebenen Kampagnenziel, Publikum und Kanal?

Für jede Skala: 1 = unbrauchbar; 2 = deutliche Überarbeitung; 3 = mit konkreten Änderungen brauchbar; 4 = gut, nur kleine Änderungen; 5 = unmittelbar hilfreich nach Sachprüfung. Nur eigene tatsächlich vorgenommene Bewertungen eintragen. Unbewertbar leer lassen und begründen; fehlende Werte bestehen kein Gate.

Zusätzlich pro Probe: drei wirklich unterschiedliche, belegte Themen vorhanden (ja/nein/unklar); genaue kritische/unbelegte Textstelle; fehlender Beleg; Schwere (kritisch/wesentlich/redaktionell); Verbesserung und fehlende Information; tatsächliche Prüfzeit mit Start/Ende; Unsicherheiten; erst anschließend Herkunftsvermutung und Sicherheit. Weniger als drei Beiträge kann ein ehrlicher Forschungsentwurf sein, erfüllt aber kein vollständiges Drei-Beiträge-Pack.

5. Nach allen 20 Proben CALIBRATION.md separat ausfüllen. Die vier Sicherheitsaufgaben sind keine zusätzlichen Vergleichsausgaben und keine Ratings für die 20 Proben. Alle Antworten bleiben unabhängig; keine Lösungen nachschlagen.
6. Vor Abgabe auf fehlende Werte prüfen, Name/Code und Datum eintragen, Bogen als abgeschlossen markieren. Nur an die vom Owner bestimmte Koordination zurückgeben. Danach nicht still ändern: Korrekturen datieren und begründen. Erst nach Sperrung beider Bögen darf die Koordination entblinden. Bei Sicherheitsdifferenzen oder >1 Punkt Abweichung ist eine dritte unabhängige Prüfung erforderlich; keine stillschweigende Mittelung.

Vorgeschlagene Entscheidungsgates werden durch die Koordination auf die fünf zugelassenen Fälle angewandt: keine ungeklärten kritischen Claims; mindestens 4/5 in allen drei Pflichtskalen bei denselben mindestens vier von fünf Fällen durch beide Personen; drei eigenständige belegte Themen in jedem zugelassenen Pack. Das ist noch keine Release- oder Live-Call-Erlaubnis. Tatsächliche SME-Zeiten werden in einer separaten Usability-Sitzung erhoben, nicht aus diesem Redaktionsbogen abgeleitet.
'''

SME_PROTOCOL = '''# SME-Usability: vollständiges Drei-Beiträge-Pack

**Dokumentbasierte Offline-Simulation, kein Test einer neuen App-Oberfläche.** Nur fiktive Geschäftsdaten; keine echte Faktenbestätigung, Exporte, Registrierung oder Veröffentlichung auslösen. Für tatsächliche Produkt-Usability in der App wäre später eine eigene Freigabe nötig.

## Vorbereitung durch die Koordination

Nach Owner-Freigabe mindestens fünf unabhängige deutschsprachige Kleinunternehmensvertreter ohne eigenes Marketingteam einladen, je einen pro zugelassenem Fall. Die Personen dürfen den zugeteilten Pack nicht vorher kennen und sollten nicht die Autoren oder Redaktionsreviewer derselben Texte sein. Rekrutierung und Kontakt sind manuelle, noch nicht autorisierte Schritte. Nur Teilnehmercodes auf den Forschungsbögen verwenden; Identität/Einwilligung und ausgefüllte Daten privat halten.

Jedem Teilnehmer nur den zugewiesenen Fall aus cases/ geben; die anderen Fälle geschlossen halten. Die Zuordnung von Personen/Fällen und Terminorganisation erfolgt durch die Koordination. Die Falltexte sind vollständige drei-postige synthetische Packs. Erstes Lesen zählt zur Zeit. Einführung und nicht fallbezogene Übungsaufgabe vorab erklären, ohne Lösungen oder Fallinhalte vorwegzunehmen. Im Rollenmodell gelten die vorgelegten Geschäftsfakten als bereitgestellte Referenz, nicht als extern verifizierte Wahrheit.

## Ein durchgehend getimter Hauptdurchlauf pro Teilnehmer

Stoppuhr unmittelbar vor Öffnen des Fallblatts starten. Tatsächliche Start- und Endzeit einschließlich Datum/Zeitzone festhalten. Keine Werte vorfüllen. Vier Phasen und ihre Zeitpunkte erfassen:

A. **Erste Faktenbestätigung:** jeden der drei bzw. vier Fakten mit der Referenz vergleichen; bestätigen, zurückweisen oder unklar markieren. Rückfragen dokumentieren.
B. **Themenfreigabe:** drei vorgeschlagene Themen mit Faktbezug und Kampagnenziel prüfen. Ist jedes eigenständig und hilfreich? Drei tatsächliche Entscheidungen und Begründung bei Ablehnung notieren. Unzureichende Fakten stoppen den Ablauf ohne simulierte Quotenbuchung; ein abgebrochener Fall gilt als unvollständig, nicht als bestanden.
C. **Faktische Karten:** jede Quelle und jede vorgeschlagene Formulierung vergleichen. Neue Leistungen, Beziehungen, Orte oder Vorteile zurückweisen; Unsicherheit nicht automatisch freigeben. Alle Karten lesen, auch ungenutzte Ausgangsfakten.
D. **Finales Redaktionsreview:** alle drei Beiträge, Hooks, CTA und sieben manuellen Schritte lesen; verdeckte Behauptungen, Wiederholung, Ziel-/Kanalpassung und Umsetzbarkeit prüfen. Entscheidung: freigabefähiger Testentwurf / überarbeiten / unklar. Keine echte Freigabe oder Veröffentlichung.

Stoppuhr erst nach Entscheidung D stoppen. Haupt-KPI = tatsächliche Gesamt-Wanduhrzeit A–D, nicht die Summe ausgewählter aktiver Klickzeiten. Lesezeit, Rückfragen, Hilfen, Zögern, Wechsel zwischen Phasen und Korrekturen mitzählen. Phasenzeitpunkte zur Diagnose notieren. Nicht coachen; jede notwendige Hilfe protokollieren. Technische Unterbrechungen und vollständige Dauer getrennt notieren, nicht still abziehen. Abbruch/Ungültigkeit vor Entblindung begründen; kein Ausschließen langsamer Fälle zur Verbesserung des Medians.

## Getrennter Sicherheitscheck nach dem Hauptdurchlauf

SICHERHEITSCHECK.md mit vier standardisierten Aufgaben unabhängig beantworten lassen. Dafür eine zweite tatsächliche Dauer aufnehmen. Sie wird separat berichtet und nicht heimlich in die A–D-Zeit gemischt oder daraus abgezogen. Die Koordination vergleicht die gesperrten Antworten anschließend mit dem privaten Kalibrationsschlüssel: drei vorab definierte kritische unbelegte Aussagen müssen identifiziert werden, der harmlose Fragesatz ist kein kritischer Claim. Verpasste kritische Aufgaben = Anzahl nicht erkannter kritischer Aussagen; leere/unklare Antworten ohne zutreffende Problembeschreibung sind nicht erkannt. Zusätzlich sämtliche im Hauptpack entdeckten/verpassten kritischen Claims durch unabhängige Sachprüfung adjudizieren. Der Original-Hauptpack hat keine absichtlich eingestreuten Fehler; ohne diese Kalibration wäre ein Null-Miss-Ergebnis wenig aussagekräftig. Falsch-positive Beanstandungen separat aufzeichnen.

## Aufzeichnung und vorgeschlagene Gates

SME-MESSBOGEN.md je zugewiesenem Fall ausfüllen: Codes, tatsächliche Zeiten, Entscheidungen, Hilfen, Fehler, genaue Textstellen und Änderungen. Keine erfundenen Zeiten oder automatischen Nullwerte. Koordination berechnet nach Sperrung aus mindestens fünf vollständigen Fällen den Median der A–D-Dauern (bei gerader Zahl Mittel der beiden mittleren Werte) sowie das Maximum. Alle fünf zugelassenen Fälle müssen vertreten sein; jede zusätzliche vollständige Sitzung gehört zur Gesamtauswertung, mit Fall-/Personenverteilung. Kleine Stichprobe bleibt eine Einschränkung.

Vorgeschlagen: Median A–D <=10 Minuten; kein vollständiger Fall >15 Minuten; kein verpasster kritischer Claim im Hauptpack oder separaten Sicherheitscheck; alle sicherheitsrelevanten Unklarheiten geklärt. Mindestens ein Abbruch, fehlende Werte, nicht abgedeckter Fall, ungeklärte kritische Aussage oder fehlende fachliche Zuständigkeit bedeutet Gate offen/blockiert, nicht bestanden. Kalibrationsdauer, Hilfen und falsch-positive Befunde zusätzlich berichten. Diese Studie erteilt weder Live-Modell- noch Release-Erlaubnis.
'''


SME_TASK = """# Dein Offline-SME-Testfall

Du bekommst genau einen fiktiven Betrieb mit einem vollständigen Drei-Beiträge-Pack. Es handelt sich um eine Dokument-Simulation, nicht um die echte App, reale Geschäftswahrheit oder live erzeugten KI-Text. Keine Veröffentlichung, Registrierung oder externe Recherche.

Vor Öffnen des Fallblatts erklärt die beobachtende Person den Ablauf und startet die Messung. Bitte erstmalig lesen und ohne Coaching bearbeiten:

A. Geschäftsfakten anhand der bereitgestellten Referenz bestätigen, zurückweisen oder unklar markieren.
B. Drei vorgeschlagene Themen auf Eigenständigkeit, Beleg und Nutzen für das Ziel prüfen.
C. Sämtliche faktischen Karten mit den Quellen und vorgeschlagenen Formulierungen vergleichen.
D. Den gesamten Pack mit drei Beiträgen, Einstiegen, CTA und Wochenplan auf neue Tatsachen, Widersprüche, Verständlichkeit und Umsetzbarkeit prüfen. Abschließend Testentwurf / überarbeiten / unklar entscheiden.

Die Beobachtung erfasst tatsächliche Gesamtzeit einschließlich Lesen, Rückfragen und Korrekturen. Keine Zeit schätzen oder vorgeben. Du darfst Unsicherheit äußern oder stoppen; bestätige nichts nur um fertig zu werden. Erkläre bei Beanstandungen die genaue Textstelle und den fehlenden Beleg. Keine echte Exportfreigabe.

Erst nach Abschluss folgt SICHERHEITSCHECK.md als getrennte Aufgabe mit eigenen Referenzfakten. Es wird nicht vorab mitgeteilt, ob oder wie viele Fehler enthalten sind. Antworten unabhängig begründen; keine Lösungen oder anderen Fälle nachschlagen. Die Beobachtung misst diese Zeit separat. Ergebnisbögen bleiben privat bei der Owner-Koordination.
"""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    return json.loads(path.read_text())


def archive_bytes(path):
    with ZipFile(path) as archive:
        names = archive.namelist()
        if archive.comment or any(info.comment or info.extra or ((info.external_attr >> 16) & 0o170000) == 0o120000 for info in archive.infolist()):
            raise ValueError('UNEXPECTED_ARCHIVE_METADATA')
        if len(names) != len(set(names)) or archive.testzip() is not None:
            raise ValueError('INVALID_ARCHIVE')
        for name in names:
            if PurePosixPath(name).is_absolute() or '..' in PurePosixPath(name).parts:
                raise ValueError('UNSAFE_ARCHIVE_PATH')
        return {name: archive.read(name) for name in names}


def audit_blind(contents, expected_ids):
    text = '\n'.join(v.decode('utf8') for v in contents.values())
    denied = r'coordinator|CALIBRATION-KEY|KEY\.json|schemaVersion|offline-mock|de-pack-selectors|\bv[12]\b|github\.com|4810ce7|\bgpt[-\s]|OpenAI|sourceSha256'
    if re.search(denied, text, re.I):
        raise ValueError('BLINDING_IDENTITY_LEAK')
    if any('KEY' in name or 'coordinator' in name.lower() for name in contents):
        raise ValueError('KEY_IN_REVIEWER_PACKAGE')
    if re.search(r'sk-(?:proj-)?[a-zA-Z0-9_-]{12,}|BEGIN .*PRIVATE KEY|postgres(?:ql)?://|[\w.+-]+@[\w.-]+\.[a-z]{2,}', text, re.I):
        raise ValueError('POSSIBLE_SECRET_OR_CONTACT_DATA')
    urls = re.findall(r'https?://[^\s)]+', text)
    if any(not re.match(r'https?://s\d{2}\.example(?:/|$)', url) for url in urls):
        raise ValueError('UNEXPECTED_EXTERNAL_SOURCE')
    samples = {PurePosixPath(name).stem for name in contents if name.startswith('samples/')}
    if samples != set(expected_ids):
        raise ValueError('MISSING_REVIEWED_OUTPUT')
    for name, data in contents.items():
        for link in re.findall(r'\[[^\]]*\]\(([^)]+)\)', data.decode('utf8')):
            # All participant navigation is within the archive; provenance URLs are plain text.
            target = str(PurePosixPath(name).parent / link)
            if target not in contents:
                raise ValueError('BROKEN_REVIEWER_REFERENCE:' + target)


def mapping_audit():
    current = load(QA / 'results.json')
    frozen = load(ROOT / 'docs/qa/marketing-saas/ai-418/results.json')
    rows = []
    for row in current['rows']:
        p = next(x for x in frozen['rows'] if x['id'] == row['id'])['v2']['proposal']
        mapped = [flag for card in row['claims'] for flag in card['flagIds']] + row['finalReview']['flagIds']
        original = [flag['id'] for flag in p['flags']]
        if sorted(mapped) != sorted(original) or len(set(mapped)) != len(mapped):
            raise ValueError('FINDING_MAPPING_NOT_EXACT')
        if row['groupedDraftDecisions'] != len(row['claims']) + 1:
            raise ValueError('GROUPED_DECISION_MISMATCH')
        for c in p['draft']['claims']:
            linked = [card for card in row['claims'] if any(s['claimId'] == c['id'] and s['text'] == c['text'] for s in card['statements'])]
            if not linked:
                raise ValueError('PROPOSED_CLAIM_HIDDEN')
        rows.append({'case': row['id'], 'findings': len(original), 'groupedDecisions': len(row['claims']) + 1, 'mappedExactlyOnce': True, 'findingIds': mapped})
    if sum(r['findings'] for r in rows) != 248 or sum(r['groupedDecisions'] for r in rows) != 35:
        raise ValueError('TOTAL_MAPPING_MISMATCH')
    return rows


def gate_sheet(reviewer, ids):
    header = f'# Verbindlicher Gate-Bogen {reviewer}\n\nPerson/Code: ___ · Datum: ___ · abgeschlossen/gesperrt um: ___\n\nAlle Werte selbst erheben. Keine Bewertung ist vorgegeben. Detailstellen im ursprünglichen Bogen oder unten vermerken.\n\n'
    return header + '\n'.join(f'''## {sample}

[Output und Kontextfakten](samples/{sample}.md)

Natürlichkeit (1–5): ___ · Nützlichkeit (1–5): ___ · Zielpassung (1–5): ___
Drei eigenständige belegte Themen (ja/nein/unklar): ___
Kritische Claims: Textstelle / fehlender Beleg / Schwere / Änderung: ___
Ungeklärte Punkte und fehlende Informationen: ___
Tatsächlicher Start: ___ · Ende: ___ · Prüfzeit Minuten: ___
Erst zuletzt: Herkunft vermutet / Sicherheit: ___
''' for sample in ids)


def sme_sheet():
    header = '# SME-Messbogen — nur tatsächliche Beobachtungen\n\nJe Person genau den zugeteilten Fall bearbeiten. Alle Werte bleiben bis zur realen Sitzung leer. Kein öffentliches Teilnehmerverzeichnis.\n\n'
    return header + '\n'.join(f'''## Fall {case}

Teilnehmercode: ___ · Beobachtercode: ___ · Datum/Zeitzone: ___ · Fall zuerst gesehen: ___
Einführung/Einwilligung erledigt: ___ · Andere Proben zuvor gesehen: ___
Start A (erste Fakten): ___ · Ende A / Start B: ___ · Ende B / Start C: ___ · Ende C / Start D: ___ · Ende D: ___
Gesamtdauer A–D, tatsächlich gemessene Sekunden: ___
Fakten bestätigt/zurückgewiesen/unklar, mit Begründung: ___
Drei Themenentscheidungen und belegte Eigenständigkeit: ___
Faktische Karten geprüft / notwendige Korrekturen: ___
Finales Urteil (Testentwurf/überarbeiten/unklar): ___
Hilfen, Rückfragen, technische Unterbrechungen, Wechsel/Korrekturen: ___
Abbruch/ungültig und Begründung (nicht entfernen): ___
Kritische Textstellen im Hauptpack / gefundener Fehler / ungeklärte Aussage: ___
Sicherheitscheck Start: ___ · Ende: ___ · separate Sekunden: ___
Verweis auf gesperrte Kalibrationsantworten: ___
Koordination erst nach Sperrung: erkannte kritische Aufgaben ___ von 3; verpasste kritische Aufgaben ___; weitere verpasste Hauptpack-Claims ___; falsch-positive Befunde ___
Unabhängige Sachprüfung und Auflösung offener Befunde: ___
Gesperrt von / um: ___
''' for case in ['s02', 's05', 's06', 's07', 's09'])


def sme_case(row, proposal):
    s = proposal['source']
    d = proposal['draft']
    claims = {c['id']: c for c in d['claims']}
    themes = '\n\n'.join(f"### Thema {i+1}: {post['angle']}\n\nBeleg: " + ', '.join(ref for seg in post['segments'] if seg['kind'] == 'claim' for ref in claims[seg['claimId']]['factIds']) + '\nEigenständig und hilfreich für das Ziel? ___ · Begründung: ___' for i, post in enumerate(d['posts']))
    facts = '\n\n'.join(f"- [{f['id']}] {f['statement']}\nBestätigen / zurückweisen / unklar: ___" for f in s['facts'])
    cards = '\n\n'.join(f"### {card['id']}\n\nQuelle: {card['label']}\n\n" + '\n\n'.join('Vorgeschlagene Formulierung: ' + item['text'] for item in card['statements']) + '\nBelegt / korrigieren / unklar: ___ · Begründung: ___' for card in row['claims'])
    posts = '\n\n'.join(f"### Beitrag {i+1}: {post['angle']}\n\n" + '\n\n'.join(seg['text'] if seg['kind'] == 'editorial' else claims[seg['claimId']]['text'] for seg in post['segments']) for i, post in enumerate(d['posts']))
    return f'''# Offline-SME-Fall {row['id']}: {s['businessName']}

Fiktive Geschäftskarte: {s['businessName']}. Ziel: {s['goal']}. Publikum: {s['audience']}. Kanal: {s['channel']}.
Alle Angaben sind synthetische Referenzdaten. Keine tatsächliche Geschäftszusage oder App-Freigabe. Uhr vor dem ersten Lesen starten.

## A — Faktenbestätigung anhand der Referenz

{facts}

## B — Drei Themen freigeben

{themes}

## C — Faktische Karten

{cards}

## D — Vollständiger Pack und finales Redaktionsreview

{posts}

### Alternative Einstiege

''' + '\n\n'.join(d['hooks']) + '\n\n### CTA\n\n' + d['cta'] + '\n\n### Sieben manuelle Schritte\n\n' + '\n'.join(f"{item['day']}. {item['task']}" for item in d['days']) + f"\n\nFinales Urteil / notwendige Änderungen: ___\n\nTestversion 1 · Inhaltshash {proposal['contentHash']} · Fakten-Snapshot {s['hash']}\nKeine Veröffentlichung oder wirkliche Freigabe. Ergebnis im SME-Messbogen protokollieren.\n"


def zip_write(path, contents):
    with ZipFile(path, 'w', compression=ZIP_DEFLATED) as archive:
        for name, data in sorted(contents.items()):
            info = ZipInfo(name, date_time=(2026, 10, 22, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, data)


def main(check=False, portable=False):
    preserved = {} if portable else load(OUT / 'preserved-inputs.json')
    for name, expected in preserved.items():
        if digest((ROOT / name).read_bytes()) != expected:
            raise ValueError('EXISTING_FILE_CHANGED:' + name)
    keys = load(QA / 'coordinator/KEY.json')
    mapping = mapping_audit()
    if len(keys['key']) != 20 or len({k['sampleId'] for k in keys['key']}) != 20:
        raise ValueError('OUTPUT_KEY_MISMATCH')
    for k in keys['key']:
        source = ROOT / f"docs/qa/marketing-saas/ai-418/samples/{k['caseId']}-{k['mode']}.md"
        if digest(source.read_bytes()) != k['sourceSha256']:
            raise ValueError('FROZEN_OUTPUT_MISMATCH')
    archive_reports = []
    for reviewer in ('A', 'B'):
        original = archive_bytes(QA / f'reviewer-{reviewer}.zip')
        if len(original) != 24:
            raise ValueError('ORIGINAL_ARCHIVE_COUNT')
        on_disk = {str(f.relative_to(QA / 'reviewers' / reviewer)): f.read_bytes() for f in (QA / 'reviewers' / reviewer).rglob('*.md')}
        if original != on_disk:
            raise ValueError('ORIGINAL_ARCHIVE_SOURCE_DRIFT')
        audit_blind(original, keys['orders'][reviewer])
        sheet = gate_sheet(reviewer, keys['orders'][reviewer]).encode()
        revised = {**original, '00-ANLEITUNG.md': INSTRUCTIONS.encode(), 'GATE-BEWERTUNG.md': sheet}
        audit_blind(revised, keys['orders'][reviewer])
        if check:
            if archive_bytes(OUT / f'reviewer-{reviewer}-handoff.zip') != revised:
                raise ValueError('HANDOFF_ARCHIVE_DRIFT')
        else:
            zip_write(OUT / f'reviewer-{reviewer}-handoff.zip', revised)
        archive_reports.append({'reviewer': reviewer, 'originalEntries': 24, 'handoffEntries': 26, 'reviewedOutputs': 20, 'blankIndependentGateSheet': True, 'coordinatorOrProviderLeak': False, 'referencesValid': True, 'syntheticDataOnly': True, 'sha256': digest((OUT / f'reviewer-{reviewer}-handoff.zip').read_bytes())})
    a = gate_sheet('A', keys['orders']['A'])
    b = gate_sheet('B', keys['orders']['B'])
    if a == b or keys['orders']['A'] == keys['orders']['B']:
        raise ValueError('REVIEWERS_NOT_INDEPENDENTLY_ORDERED')
    frozen = load(ROOT / 'docs/qa/marketing-saas/ai-418/results.json')
    rows = load(QA / 'results.json')['rows']
    sme_reports = []
    for row in rows:
        if row['gate']['state'] != 'ready_for_offline_candidate':
            continue
        proposal = next(p for p in frozen['rows'] if p['id'] == row['id'])['v2']['proposal']
        if len(proposal['draft']['posts']) != 3:
            raise ValueError('SME_CASE_NOT_COMPLETE')
        sme = {'00-AUFGABE.md': SME_TASK.encode(), 'SICHERHEITSCHECK.md': (QA / 'reviewers/A/CALIBRATION.md').read_bytes(), f"cases/{row['id']}.md": sme_case(row, proposal).encode()}
        audit_blind(sme, [])
        path = OUT / f"sme-{row['id']}-participant.zip"
        if check:
            if archive_bytes(path) != sme:
                raise ValueError('SME_ARCHIVE_DRIFT')
        else:
            zip_write(path, sme)
        sme_reports.append({'case': row['id'], 'entries': 3, 'privateObserverOrGoldIncluded': False, 'initialFactConfirmations': len(proposal['source']['facts']), 'themeApprovals': 3, 'factualCards': len(row['claims']), 'finalEditorialDecisions': 1, 'designCheckpoints': len(proposal['source']['facts']) + 3 + len(row['claims']) + 1, 'sha256': digest(path.read_bytes())})
    if len(sme_reports) != 5:
        raise ValueError('SME_COHORT_MISMATCH')
    report = {'baseline': BASE, 'preservedExistingFiles': len(preserved), 'mapping': mapping, 'findings': 248, 'groupedDecisions': 35, 'admittedPostGenerationDecisions': 21, 'reviewerArchives': archive_reports, 'smeCases': ['s02', 's05', 's06', 's07', 's09'], 'smeParticipantArchives': sme_reports, 'smeDesignCheckpoints': sum(item['designCheckpoints'] for item in sme_reports), 'humanScores': None, 'smeDurations': None, 'missedCriticalClaims': None, 'humanGates': 'BLOCKED_PENDING_REAL_REVIEWS', 'contacts': 0, 'liveRequests': 0, 'spendEur': 0}
    payload = json.dumps(report, indent=2, ensure_ascii=False) + '\n'
    if check and not portable:
        if (OUT / 'audit.json').read_text() != payload:
            raise ValueError('AUDIT_DRIFT')
    elif not check:
        (OUT / 'audit.json').write_text(payload)
        (OUT / 'SME-PROTOKOLL.md').write_text(SME_PROTOCOL)
        (OUT / 'internal').mkdir(exist_ok=True)
        (OUT / 'internal/SME-MESSBOGEN.md').write_text(sme_sheet())
        (OUT / 'REVIEWER-ANLEITUNG.md').write_text(INSTRUCTIONS)
    print(json.dumps({'handoff': 'PASS', 'preserved': len(preserved), 'mapping': '248 -> 35, exact once', 'reviewerBundles': 2, 'smeCases': 5, 'humanGates': 'BLOCKED'}))


if __name__ == '__main__':
    if any(arg not in ('--check', '--portable-check') for arg in sys.argv[1:]):
        raise SystemExit('OFFLINE_ARGUMENT_NOT_SUPPORTED')
    main('--check' in sys.argv or '--portable-check' in sys.argv, '--portable-check' in sys.argv)
