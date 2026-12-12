# Wirkfaden · Release candidate handoff

Branch `feat/wirkfaden-mvp-integration-20261102`. Base commit `bc263a684d2e83b975780bdec2b5471ec45a0d82` plus the preserved local working changes. Remote develop observed at `5b09183a30ddaa5f29122ef03e7256de170c90a9`. This is local verification. A committed and remotely tested candidate remains open.

The preflight inventoried 22 modified tracked files and hashed 46 existing untracked files, including private material without using it in the handoff. All 46 rechecked successfully. The tracked diff outside `workspace.integration.test.ts` matched the starting diff byte for byte. The integration test additions cover immutability and invalidation. Review materials and this report are new under this directory. The index is empty.

| Verification | Result |
| --- | --- |
| Copy samples | Byte-for-byte reproduction. WF01–WF03 retain 9 distinct hooks, 9 route-matched CTAs and 9 post-linked plan entries. WF04 remains blocked. |
| Exact approved export | PostgreSQL compares all approved post bodies with export bytes. Fresh browser ZIPs match for all three post files and the plan, pass CRC and have only the expected entries. The browser edit keeps its final paragraph, while stale CTA excerpts are omitted from the plan. |
| Calendar and export | Scheduling, moving, recording manual publication and repeated downloads preserve the saved Pack and approvals. The calendar record is an operator-confirmed marker. |
| Media and brand context | Mock rebind requires fresh combined review and preserves both saved text versions. Existing tests reject stale or altered images and allow eligible text-only downloads. A company context change revokes export eligibility while preserving historical content. |
| Negative export | Both export scopes reject a corrupted text approval binding. The suite also covers unapproved, historical and cross-tenant omissions and denials. |
| Operational safety | Isolated loopback PostgreSQL and synthetic local mail. Offline network guard. Git deployment flag stays false. GitHub Actions, physical devices, screen reader, deployment and live-model use remain unverified for this candidate. |

## Independent review · PENDING

Send [WIRKFADEN-REDAKTION.zip](WIRKFADEN-REDAKTION.zip) to the German-language editor and [WIRKFADEN-KMU.zip](WIRKFADEN-KMU.zip) to a German SME owner or qualified representative. Each starts at `START.md`. The editor receives 13 blank rows and the SME receives four blank rows. The SME checks the two browser ZIPs as a separate output exercise after reading the WF01 draft. Use the frozen criteria in the packets and preserve returned files separately under private reviewer IDs. Do not distribute the earlier AI pre-review with either packet. No reviewer has been contacted or scored in this task.

| Artifact | SHA-256 |
| --- | --- |
| Redaktion ZIP | `fdfb570f6eb4c63f0c4f999b5a622645c68fba44bf87f8ac61170fec3c953a26` |
| KMU ZIP | `a2a72b23872d44e20a8b4dab977b5a6ed08ed7171003ca014f74fc2fe9786329` |
| Browser texts ZIP | `2657d82af0abf9e4345bfed59fddf628fa0128a049499478b9efedb3d0315080` |
| Browser campaign ZIP | `1ccb2a315932cabb3ee7e5b13d5bfa9b956147e101fd13fd350054b792e625f7` |

**GO for independent offline review. NO-GO for a paid experiment, paid pilot or production.** See the [release checklist and severity assessment](RELEASE-CHECKLIST.md) and the [proposed live evaluation plan](LIVE-EVAL-PLAN.md).

## Test results

The [machine-readable local run](TEST-SUMMARY.json) passed all 17 stages. Marketing unit and security tests recorded 318 passed, 0 failed and 108 skipped. The isolated PostgreSQL stage ran 139 tests with 0 failed and 0 skipped. Authenticated Chrome completed 1,870 checks, PDF intake completed 26, closed access completed 30 and the D2 demo completed 271. The browser checks covered 1440, 1024, 768, 390 and 375px. TypeScript, Marketing build, migration idempotency and integrity all passed. Lint recorded zero errors and five existing warnings.

Raw browser evidence and run logs are under `/private/tmp/wirkfaden-rc.kej3Nq/`. The private test state remains outside the reviewer packets. The temporary PostgreSQL container and browser services were stopped after verification.
