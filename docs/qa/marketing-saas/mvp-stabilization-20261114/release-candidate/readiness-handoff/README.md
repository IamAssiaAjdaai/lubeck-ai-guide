# Wirkfaden · Local release readiness

**GO for independent offline review. Independent Human Acceptance PENDING. Production, paid pilot and live AI execution NO-GO.**

- [Reviewer handoff, both attachments and scorecard instructions](REVIEWER-INDEX.md)
- [German editorial invitation](EINLADUNG-REDAKTION.md) and [German KMU invitation](EINLADUNG-KMU.md)
- [Returned-scorecard validator](validate_scorecards.py)
- [Exact candidate source manifest](CANDIDATE-SOURCES.sha256) and [CI evidence plan](CI-EVIDENCE-PLAN.md)
- [Operational audit with blockers](OPERATIONS-AUDIT.md) and [local test summary](TEST-SUMMARY.json)

Both reviewer ZIPs matched the existing SHA-256 values and their source files. CRC checks passed, including the nested download examples. Both contain the revised WF01–WF04, role instructions, frozen criteria, the matching rubric and respectively 13 and four blank review rows. The KMU ZIP also includes both sample downloads. No prior AI scores or reviewer credentials are present. Use the drafts as separate invitations. Recipient selection and dispatch remain with the owner.

The fresh canonical loopback run passed all 17 stages. Unit/security 318 passed, zero failed, 108 skipped. PostgreSQL 139 passed, zero failed or skipped. Authenticated browser 1,870 checks, PDF intake 26, closed access 30 and D2 demo 271. Typechecks, migration rerun, integrity and Marketing build passed. Lint reported zero errors and five existing warnings. The validator passed eight synthetic scenarios including blank, complete, missing coordinator confirmation, overtime, missed critical claim, invalid seconds, known AI label and duplicate rows. Synthetic validator scores were confined to a temporary directory. Reviewer files remain blank.

The existing tracked patch and all 64 pre-existing untracked files matched the start of this turn. The index remained empty. The only new files are the nine linked artifacts in this folder. No remote mutation occurred. The audit used disposable PostgreSQL, synthetic media and an offline runner. No runtime code changes were needed.
