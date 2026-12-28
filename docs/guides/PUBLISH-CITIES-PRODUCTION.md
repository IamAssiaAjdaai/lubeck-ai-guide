# Publishing the German cities to production (owner checklist)

Status 2026-12-26. All steps that touch production are run by the owner.
Import is NOT launch approval. `launchReady` is a human decision.

## Step 0 - what is ready in the repo
Manifests in `content-imports/`: berlin, duesseldorf, regensburg, bremen, nuernberg, heidelberg (de + en, draft only).

## Step 1 - import drafts into production (owner, explicit)
1. Make sure develop is deployed and migrations are applied (`npm run db:migrate` against production, only with your own approval).
2. In a terminal, with the PRODUCTION DATABASE_URL set only in that shell (never paste it in chat):
   `npm run city:import -- ./content-imports/regensburg.json`
   Repeat per city. It is idempotent and creates drafts only.
3. Check: `npm run content:readiness -- --city=regensburg`

## Step 2 - blockers a human must clear per city (Admin web)
- Photos: add key images with reviewed usage rights, then approve them.
- Audio: exact-locale audio (de, en) from a real TTS key or a human recording, approved.
- Text review: mark de and en content reviewed.
- Places: reach the target (20 per city). Today: Berlin 20, Regensburg 13, Duesseldorf 6, Bremen 5, Nuernberg 5, Heidelberg 4.
- Knowledge: activate source-linked verified chunks (they import inactive).
- Walking tour: review the draft tour, then publish.

## Step 3 - publish
Admin -> Cities: move places and tours draft -> in review -> approved -> published, then publish the city.

## Step 4 - QA and launch decision
Record web, native and traveler QA in the readiness fields, check `content:readiness` shows no blockers, then approve launch.

## Suggested order
Berlin first (already 20 places), then Regensburg. Others need more places.
