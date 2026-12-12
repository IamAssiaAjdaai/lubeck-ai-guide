# Release 1.0.0: Worker rollback and migration numbering

Scope: Cloudflare Worker `citywalk-production` and the Production database for the CITYWALK 1.0.0 web/API release. This page records facts collected on 2026-12-12, including the release itself; it does not authorize any deploy, rollback, secret change or migration. Every Production action stays owner-approved.

## Released: 1.0.0 is live (2026-12-12)

| Item | Value |
| --- | --- |
| Live Worker version | `eb78e0c5-6e64-4e5f-ad53-af3682fdbbcd`, 100% of traffic |
| Deployment | `58692b17-035b-4308-8ed6-7b2487309a01`, 2026-12-12 13:51:22 UTC |
| Code | main `186b09e3a8e1aada11b0bdf5b3aaa42314c61625`, tag `v1.0.0`; built with `npm run build:vinext` from a clean worktree and uploaded with `cf workers versions create --prebuilt` |
| Secrets | 17: the 11 earlier names (with a new `GROQ_API_KEY` value) plus the six new release names |
| Database | No migration run. Neon backup branch `backup-pre-1.0.0` (`br-damp-shape-b2pji8ii`, from production, no expiry) was created before the release. |

Smoke test on `eb78e0c5`, all passed:

- `/`, `/privacy`, `/terms`, `/imprint`, `/support` and `/account-deletion` return 200 with no "not configured" block, and `/imprint` shows the phone with a `tel:` link;
- `/.well-known/apple-app-site-association` is valid and has `26RHL829H8.com.citywalk.app`;
- `/.well-known/assetlinks.json` is valid and has 3 SHA-256 fingerprints (app signing, previous app signing, upload);
- `/explore`, `/en/lubeck` and `/de/lubeck` return 307 to `/`;
- `POST /api/guide` for `lubeck`/`holstentor` returns 200 with sources, and `wrangler tail` shows no AI provider 401, no 5xx and no exceptions.

### First promotion rolled back

| Time (UTC) | Action | Deployment |
| --- | --- | --- |
| 13:35:56 | `ffc1de53-ad94-4c19-a848-081df243dd58` (release code, 17 secrets) promoted to 100% | `a0432e57-5c90-4523-9c64-d036d8fc9d9f` |
| 13:37:00 | Rolled back to `bb3fd48b` after about 64 s: `assetlinks.json` had 2 of 3 fingerprints (upload key not staged). All other checks run had passed. | `d5c40a08-032b-4997-a925-c5b5c72d8e36` |
| 13:45:16 | `eb78e0c5` created: `ffc1de53` plus `CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS` re-staged with all three keys (not deployed) | – |
| 13:51:22 | `eb78e0c5` promoted to 100% | `58692b17-035b-4308-8ed6-7b2487309a01` |

## Rollback target

| Item | Value |
| --- | --- |
| Rollback Worker version | `bb3fd48b-8f76-4bb6-aec7-bc9d9db5bc86` |
| Serving since | 2026-12-03 04:04 UTC (deployment `291b85fe-31af-42f4-9eea-c90718cc8900`), 100% of traffic |
| Production database | 31 ledger rows (migrations `0000`–`0030`, City Chat `0028`–`0030` included). The 1.0.0 release is code-only and applies no migration, so a rollback needs no database change. |

Before the release deploy, confirm the active version is still `bb3fd48b` at 100%:

```bash
npx wrangler deployments list --name citywalk-production --json
```

The last array element is the active deployment. If it is not `bb3fd48b` at 100%, stop and find out why before deploying.

### A rollback restores the invalid Groq key

`bb3fd48b` carries its own secret bindings. Its `GROQ_API_KEY` is the key Groq rejects with HTTP 401 `invalid_api_key` (seen in `wrangler tail`, 2026-12-11). The release version carries a new key.

Rolling back to `bb3fd48b` therefore:

- brings the old, invalid Groq key back with it;
- drops the secrets staged for 1.0.0: `CITYWALK_LEGAL_OPERATOR_NAME`, `CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS`, `CITYWALK_LEGAL_OPERATOR_POSTAL_CITY`, `CITYWALK_LEGAL_PHONE`, `CITYWALK_APPLE_APP_LINK_TEAM_ID` and `CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS`. `bb3fd48b` has none of them; its code is older and does not read them;
- makes `POST /api/guide` fail closed with a generic error and `AI_PROVIDER_AUTH_FAILED` events. Content, walks and auth are unaffected (see [AI provider outage](./INCIDENT_RUNBOOKS.md#ai-provider-outage));
- is refused by `wrangler versions deploy`: Cloudflare answers "A secret has changed since this version was active … GROQ_API_KEY" (code 10220). Use `cf workers deployments create` with `--bypass-deployment-checks`. This exact command was used successfully at 13:37:00 UTC on 2026-12-12:

```bash
npx cf workers deployments create --worker citywalk-production --strategy percentage --bypass-deployment-checks \
  --versions '[{"version_id":"bb3fd48b-8f76-4bb6-aec7-bc9d9db5bc86","percentage":100}]'
```

`cf` needs its own login (`npx cf auth login`); being logged in to wrangler is not enough. On `bb3fd48b`, `/imprint` returns 404 (older code), and the app-link files lack the 1.0.0 values.

After a rollback, either accept the AI Guide outage until a fixed release is deployed, or create a new version from `bb3fd48b` with the new key (an owner-approved secret change). Then revoke the old Groq key only once no deployed version uses it.

## Earlier production switches to `7bc3f7dd` (2026-12-04/05)

`7bc3f7dd-215b-4695-9a1b-af573b87afd8` ("pinned final launch RC") was uploaded as a not-deployed version on 2026-12-04 and checked on its protected preview URL. A Codex session then switched Production traffic to it three times, each time with explicit owner approval naming `bb3fd48b` as the rollback target. An automatic controller rolled back on any failed check, or if the owner's signed-in post-switch check did not arrive within the 10-minute window.

| # | Switched (UTC) | Switch deployment | Rollback deployment | Outcome |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-04 17:41:54 | `b08aa0c8-4c7e-4b47-8125-f990b9e8ede3` | `0b922fc8-7038-4a59-b275-ac8a8c20f1a7` | Rolled back within seconds: reason `HTTP_STATUS`. `GET /api/guide/eligibility?citySlug=lubeck&scope=city` returned 400 because the old Worker was still answering during propagation (it requires a place slug). |
| 2 | 2026-12-04 21:33:33 | `49502417-5fb8-49fc-b276-25cf6cd23d56` | `ade8f257-9834-461e-aa33-7c3bb544936a` | Rolled back: "Verification window expired". Public checks passed; the owner's signed-in check did not arrive in time. |
| 3 | 2026-12-05 06:57:12 | `6f3cd328-f59c-44b9-9bc0-629895779ee7` | `ad885707-026a-4912-b882-7723a9e124dc` | Rolled back: "Verification window expired", same reason. |

Each time, Production went back to `bb3fd48b` at 100%, and the homepage and Lübeck content API returned 200 afterwards. The receipts and logs account for these three switches only.

What this means for release day:

- Never run `wrangler versions deploy` on `7bc3f7dd` or on any version created from it by `versions secret put`: that would deploy `7bc3f7dd`'s code, not release/1.0.0.
- Probes for new endpoints must allow for propagation: the old Worker can still answer for up to about 60 seconds after a switch.

## Staged release secrets (2026-12-12)

The owner ran the secret-staging script on 2026-12-12. It refused to run unless `bb3fd48b` was at 100% and `7bc3f7dd` was the newest version, compared their secret names (identical, 11 each), then added six secrets with `wrangler versions secret put` (upload only, no deploy):

- `CITYWALK_LEGAL_OPERATOR_NAME`, `CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS`, `CITYWALK_LEGAL_OPERATOR_POSTAL_CITY`
- `GROQ_API_KEY` (the new key)
- `CITYWALK_APPLE_APP_LINK_TEAM_ID`, `CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS`

Result: newest version `29aa9352-a4ae-4e22-8350-5bde7c6b55ea`, **not deployed**. Live traffic stayed on `bb3fd48b` at 100%. Values are not recorded here.

`29aa9352` is a copy of `7bc3f7dd`'s code plus these secrets. **Never deploy `29aa9352` itself.**

### Seventh secret: `CITYWALK_LEGAL_PHONE`

§ 5 DDG expects a second fast contact channel besides email. PR #482 adds an optional `CITYWALK_LEGAL_PHONE`: it is shown on `/imprint` as a `tel:` link when set, and the page keeps the email-only contact when it is unset. A set but malformed value (not `+` with 7–15 digits) makes the imprint fail closed, and `legal:check` reports it. PR #482 must reach main before the 1.0.0 deploy for the phone to show.

Stage it with `stage-legal-phone.zsh` from the owner's release notes folder. The script:

- stops unless `bb3fd48b` is at 100% and `29aa9352` is the newest version;
- checks that `29aa9352` holds the 11 live secrets plus the six staged ones;
- prompts for the phone and validates it with the app's rule;
- runs one `wrangler versions secret put CITYWALK_LEGAL_PHONE` (upload only, no deploy);
- checks that traffic is unchanged and that the new version holds all seven release secrets, then prints `NEW VERSION ID`.

Record that id here as the **staged base** once it exists. Like `29aa9352`, its code is `7bc3f7dd`: **never deploy it itself**.

## Release-day checklist (Worker), as planned

Kept for the record. The release followed it, with these differences:

- step 2: the newest version was `37f0190a` (the phone staged on top of `29aa9352`);
- step 3: the upload command was `cf workers versions create --prebuilt`, not `wrangler versions upload`, because the build output has no wrangler config;
- an extra fingerprint re-stage was needed (see "First promotion rolled back").


1. `npx wrangler deployments list --name citywalk-production`: the active deployment must be `bb3fd48b` at 100%.
2. `npx wrangler versions list --name citywalk-production`: the newest version must be the staged base, the version `stage-legal-phone.zsh` printed (one version on top of `29aa9352`). If the newest is still `29aa9352`, the phone is not staged yet: run that script first. Anything else means someone uploaded since; stop and find out what changed before going on.
3. Upload release/1.0.0 as a new, not-deployed version. It inherits the seven release secrets from the staged base.
4. Check that the new version's secret names include all seven (`CITYWALK_LEGAL_OPERATOR_NAME`, `CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS`, `CITYWALK_LEGAL_OPERATOR_POSTAL_CITY`, `CITYWALK_LEGAL_PHONE`, `GROQ_API_KEY`, `CITYWALK_APPLE_APP_LINK_TEAM_ID`, `CITYWALK_ANDROID_APP_LINK_SHA256_CERT_FINGERPRINTS`), then promote that version (not `29aa9352`, not the staged base).
5. If it fails: roll back to `bb3fd48b` (see above). The AI Guide will be down and the seven release secrets will be gone until a fixed release is deployed.

## Database migrations: canonical numbering

- City Chat migrations `0028`–`0030` (from commit `1dbbed3`, pushed as `backup/2026-12-12/city-chat-0028-0030`) are canonical. They are applied in Production, and the ledger holds their hashes and `when` values.
- When they land on develop, the SQL must be byte-identical and the journal entries must keep the same `tag`, hash and `when`. The Drizzle migrator only applies files whose `when` is greater than the newest ledger row's, so a changed or lower `when` is skipped silently.
- Any other branch that adds its own `0028` or `0029`, such as the CMS editorial work (`backup/2026-12-12/cms-editorial-wip`: `0028_place_narration_script`, `0029_place_season_window`) or seasonal content (`backup/2026-12-12/seasonal-content-wip`: `0028_place_season_window`), must be regenerated as `0031` or higher on top of the City Chat migrations before it merges.
