# Isolated operational audit

| Severity | Area | Evidence and remaining work |
| --- | --- | --- |
| BLOCKER | Humans | Independent editorial and SME acceptance PENDING. Dispatch requires the owner to select and contact real reviewers. The validator needs coordinator confirmation from the original submissions. |
| BLOCKER | Deployment | Existing runtime deliberately accepts loopback only and requires demo mode for the workspace. Release needs owner approval, isolated preproduction infrastructure, TLS and session/origin verification, private storage, operational ownership and rollback rehearsal. |
| BLOCKER | Production backup / restore | Local logical DB and media restoration passed. Encryption, key custody, off-host storage, backup expiry, restore after erasure, target RPO/RTO and preproduction traffic-switch rehearsal remain open. |
| HIGH | Privacy and whole-account retention | PDF previews expire after 15 minutes in memory. Selected facts can persist alongside provenance. Workspace draft cleanup uses 30 days when a project draft is accessed. Creative cleanup covers expired/deleted metadata at 30 days and eligible settled records at 90 days, while retaining uncertain charges. Creative erasure is owner-only and excludes core company and Pack history. Approve and demonstrate whole-account deletion, scheduled retention, backup handling and operator access before release. No compliance certification is claimed. |
| HIGH | Live provider cost | Mock text/provider failure, mocked image transport, duplicate admission, uncertain holds and kill switch tests ran locally. The image transport requires server enablement, unexpired spend approval, price-bound verification and a global switch. Text live configuration uses operator rates, reservations, no SDK retries and a global stop after overrun. The existing per-Pack reservation ceiling is €0.75. The proposed experiment's tighter envelope remains unverified against real provider liability. |
| HIGH | Remote CI | Exact candidate remains uncommitted. Separate authorization for commit/push and review of exact revision or integration workflow is needed. |
| MEDIUM | Manual acceptance | Physical device, VoiceOver and forced PDF parser timeout recovery remain open. |
| LOW | Existing lint | Five image-element warnings remain. |

## Local restore evidence

Restored a custom PostgreSQL dump of the synthetic test database into a fresh database in the isolated container. Matched nonempty count and row-content digest inventories for all 48 public tables. The Marketing verifier passed on the restore with eight migration records and 289 contexts. This test includes saved versions, approvals, and ledger rows populated by the acceptance tests.

Restored the separate synthetic browser database and two private-media files into fresh targets. Both files matched their original bytes and had private file modes. The restored job output SHA-256 matched its stored metadata, and the approved source reference resolved to the restored file. The Marketing verifier passed with eight migrations and six contexts. The media check compared files and DB references. A restored-stack browser access replay and an encrypted coordinated backup are still open.

Before a future traffic switch, stop writes while taking a compatible DB and media snapshot or use a verified coordinated snapshot mechanism. Restore privately, apply the approved erasure policy, verify media hashes, tenant access, immutable versions and uncertain cost holds, then rehearse switching and reverting. Retain operator and audit evidence under the approved policy.

The [controlled live evaluation proposal](../LIVE-EVAL-PLAN.md) remains NO-GO. It proposes six requests at most and a €0.75 total admission ceiling. This turn incurred zero paid requests.
