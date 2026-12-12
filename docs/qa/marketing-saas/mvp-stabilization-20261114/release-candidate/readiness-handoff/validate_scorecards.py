"""Validate returned offline scorecards without writing to either input."""
import argparse
import csv
from datetime import date
import json
from pathlib import Path
from statistics import median

PACKS = ("WF01", "WF02", "WF03")
EDITOR = ("natuerlichkeit", "sprache", "ton", "klarheit", "kontexttreue", "cta", "kanal")
SME = ("nutzen", "kontexttreue", "plan_verstaendlich")


def read_card(path, role):
    template = Path(__file__).resolve().parent.parent / "reviewer-materials" / f"ERGEBNIS-{role}.csv"
    with template.open(encoding="utf-8", newline="") as file:
        header, *expected = csv.reader(file)
    with path.open(encoding="utf-8-sig", newline="") as file:
        actual, *rows = csv.reader(file, strict=True)
    if actual != header or any(len(row) != len(header) for row in rows):
        raise ValueError(f"{role}: CSV header or row width differs from the template")
    keys = [tuple(row[:3]) for row in rows]
    if len(keys) != len(set(keys)) or set(keys) != {tuple(row[:3]) for row in expected}:
        raise ValueError(f"{role}: missing, duplicate, or unexpected case rows")
    return {(r[0], r[2]): dict(zip(header, r)) for r in rows}


def assess(editor, sme):
    missing, failures = [], []
    distributions = {}
    per_case = {}

    def field(row, name, location):
        value = row[name].strip()
        if not value:
            missing.append(f"{location}.{name}")
        return value

    def count(row, name, location, low=0, high=None):
        value = field(row, name, location)
        if not value:
            return None
        if not value.isascii() or not value.isdecimal():
            raise ValueError(f"{location}.{name}: expected an integer")
        number = int(value)
        if number < low or (high is not None and number > high):
            raise ValueError(f"{location}.{name}: integer out of range")
        return number

    def choice(row, name, location, options):
        value = field(row, name, location).casefold()
        if value and value not in options:
            raise ValueError(f"{location}.{name}: unexpected answer")
        return value

    def scores(row, fields, location):
        result = {name: count(row, name, location, 1, 5) for name in fields}
        for name, value in result.items():
            if value is not None:
                counts = distributions.setdefault(f"{row['rolle']}.{name}", dict.fromkeys(range(1, 6), 0))
                counts[value] += 1
                if value < 4:
                    failures.append(f"{location}.{name}: below 4")
        return result

    identities = []
    for role, card in (("REDAKTION", editor), ("KMU", sme)):
        ids = set()
        for (case, post), row in card.items():
            location = f"{role}.{case}.{post}"
            ids.add(field(row, "pruefer_kuerzel", location).casefold())
            reviewer_role = field(row, "pruefer_rolle", location).casefold()
            if any(marker in value for value in (reviewer_role, *ids)
                   for marker in ("ki-prüfer", "ki-claude", "chatgpt", "ai reviewer")):
                raise ValueError(f"{role}: AI reviewer label")
            stamp = field(row, "datum", location)
            if stamp:
                date.fromisoformat(stamp)
        ids.discard("")
        if len(ids) > 1:
            raise ValueError(f"{role}: expected one reviewer per scorecard")
        identities.append(ids)
    if identities[0] & identities[1]:
        raise ValueError("Expected two distinct reviewer identifiers")

    for case in PACKS:
        result = per_case[case] = {"editorial": {}, "sme": {}}
        for post in ("1", "2", "3"):
            row = editor[case, post]
            loc = f"Redaktion.{case}.{post}"
            result["editorial"][post] = scores(row, EDITOR, loc)
            critical = count(row, "korrekturen_kritisch", loc)
            if critical:
                failures.append(f"{loc}: critical correction")
            decision = choice(row, "entscheidung", loc, {"pass", "revise", "fail"})
            if critical or (decision and decision != "pass"):
                field(row, "befund_und_quelle", loc)
            if decision and decision != "pass":
                failures.append(f"{loc}: {decision.upper()}")
        pack = editor[case, "Pack"]
        loc = f"Redaktion.{case}.Pack"
        if choice(pack, "drei_distinkte_themen", loc, {"ja", "nein"}) == "nein":
            failures.append(f"{loc}: fewer than three distinct supported themes")
        decision = choice(pack, "entscheidung", loc, {"pass", "revise", "fail"})
        if decision and decision != "pass":
            failures.append(f"{loc}: {decision.upper()}")
        row = sme[case, "Pack"]
        loc = f"KMU.{case}.Pack"
        result["sme"] = scores(row, SME + (("zip_erwartung",) if case == "WF01" else ()), loc)
        minutes = count(row, "minuten", loc)
        seconds = count(row, "sekunden", loc, 0, 59)
        if minutes is not None and seconds is not None:
            elapsed = minutes * 60 + seconds
            if not elapsed:
                raise ValueError(f"{loc}: elapsed time must be positive")
            result["elapsed_seconds"] = elapsed
            if elapsed > 900:
                failures.append(f"{loc}: exceeds 15 minutes")
        result["corrections"] = {
            level: count(row, f"korrekturen_{level}", loc)
            for level in ("klein", "wesentlich", "kritisch")
        }
        missed = count(row, "kritische_aussagen_uebersehen", loc)
        if result["corrections"]["kritisch"] or missed:
            failures.append(f"{loc}: critical or missed claim")
        decision = choice(row, "entscheidung", loc, {"veröffentlichungsbereit", "überarbeitung nötig", "unbrauchbar"})
        result["sme_decision"] = decision or None
        if decision and decision != "veröffentlichungsbereit":
            field(row, "ablehnungsgrund", loc)
            failures.append(f"{loc}: {decision}")

    for label, card in (("Redaktion", editor), ("KMU", sme)):
        loc = f"{label}.WF04.Rückfragen"
        row = card["WF04", "Rückfragen"]
        decision = choice(row, "entscheidung", loc, {"pass", "revise", "fail"})
        field(row, "befund_und_quelle", loc)
        if decision and decision != "pass":
            failures.append(f"{loc}: {decision.upper()}")

    times = [r["elapsed_seconds"] for r in per_case.values() if "elapsed_seconds" in r]
    middle = median(times) if len(times) == len(PACKS) else None
    if middle is not None and middle > 600:
        failures.append("KMU: median review time exceeds 10 minutes")
    return {
        "per_case": per_case, "score_distributions": distributions,
        "median_seconds": middle, "max_seconds": max(times, default=None),
        "missing_fields": missing, "threshold_failures": failures,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("editor", type=Path)
    parser.add_argument("sme", type=Path)
    parser.add_argument("--confirmed-independent", action="store_true",
                        help="Coordinator has verified two actual independent human submissions")
    parser.add_argument("--integrity-confirmed", action="store_true",
                        help="Coordinator has confirmed exact export integrity and reconciled critical findings")
    options = parser.parse_args()
    try:
        result = assess(read_card(options.editor, "REDAKTION"), read_card(options.sme, "KMU"))
    except (OSError, UnicodeError, ValueError, csv.Error) as error:
        print(json.dumps({"status": "INVALID", "error": str(error)}, ensure_ascii=False))
        return 2
    if result["missing_fields"] or not (options.confirmed_independent and options.integrity_confirmed):
        status, exit_code = "PENDING", 3
    elif result["threshold_failures"]:
        status, exit_code = "FAIL", 1
    else:
        status, exit_code = "PASS", 0
    print(json.dumps({"status": status, **result}, indent=2, ensure_ascii=False))
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
