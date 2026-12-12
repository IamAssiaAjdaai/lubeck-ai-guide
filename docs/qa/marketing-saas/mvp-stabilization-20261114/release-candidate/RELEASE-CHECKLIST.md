# Release candidate checklist

| Severity | Gate | Evidence required |
| --- | --- | --- |
| BLOCKER | Independent editorial and SME acceptance | PENDING. Completed, independently submitted scorecards, actual timings and per-case threshold decision. |
| BLOCKER | Production runtime and isolation | The current Marketing API explicitly requires loopback and synthetic workspace mode. A separately authorized candidate needs a scoped deployment design and isolated preproduction proof for the Marketing frontend, API, storage, DB and mail. Verify exact deployed revision, TLS, sequestered secrets, closed registration and origin/session settings. |
| BLOCKER | Backup and rollback | Exercise encrypted Marketing-only DB and private media backup and restore in isolated infrastructure. Verify migration journal, immutable versions, approval hashes, media digests, tenant separation and usage holds. Record recovery time and data loss against owner-approved RTO/RPO. |
| BLOCKER | Paid pilot and commercial release | Require separate owner release approval, commercial/legal acceptance, external access decision, and the gates in this table. |
| HIGH | Current candidate GitHub CI | Local gate has separate evidence. After a reviewed commit and explicit push approval, verify required workflows for the exact candidate on the intended base. Check deployment stays disabled before external CI. |
| HIGH | Privacy and operational controls | Approve fact/PDF and media retention, data processing, backup expiry, access logging, erasure and incident ownership. Exercise deletion/restore interactions. Confirm logs and artifacts exclude customer text, credentials and session state. |
| HIGH | Cost controls and provider release | Provider modes remain off. Prove reservation, concurrency, no retry, kill switches and unknown-charge reconciliation on the exact approved experiment configuration. Record the maximum liability decision before any live run. |
| MEDIUM | Manual accessibility and devices | Actual VoiceOver and physical iPhone/Android QA for intake through export. Record keyboard and focus behavior separately from browser emulation and axe. |
| MEDIUM | PDF timeout recovery | Induce a timeout in the isolated parser harness, prove no persisted intake, then recover after cooldown. Existing size, malformed file and isolation tests provide separate coverage. |
| LOW | Existing lint warnings | Review five existing image-element warnings during routine frontend maintenance. |

## Release and rollback sequence

1. Preserve a reviewed candidate identifier and the previous runnable configuration. Take a Marketing-only backup and prove restore with isolated credentials. Confirm registered migration and file hashes.
2. Rehearse with isolated preproduction. Verify session and tenant permission denials, closed access, export and calendar gates, provider and billing switches, and absence of publication side effects. Production promotion needs a separate owner decision.
3. On a material authorization, integrity, availability or cost incident, close admissions, stop affected workers and disable provider egress. Preserve Pack versions, billing holds and audit evidence. Roll frontend and API together to the previous compatible candidate. Check migration compatibility before reverting code. If data restore is needed, restore into an isolated target, compare data and media, then obtain approval for any traffic switch.
4. Recheck tenant boundaries, stored text, export approval and usage integrity before reopening access. Keep the release record tied to the candidate and operator actions.
