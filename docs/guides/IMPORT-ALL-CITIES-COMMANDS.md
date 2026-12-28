# Import all six cities into production (as drafts)

Do this on your own machine. Never paste the production DATABASE_URL in chat.

## Before you start
1. Merge PR #637 (Düsseldorf) and PR #639 (Bremen, Heidelberg) into `develop`.
2. Update your checkout so all six files exist and are current:

```bash
git checkout develop && git pull
```

3. In the SAME terminal window, set the production database address (replace the text, keep the quotes):

```bash
export DATABASE_URL="PASTE-PRODUCTION-URL-HERE"
```

## Step 1: import one city first (Berlin) and check it

```bash
npm run city:import -- ./content-imports/berlin.json
```

Expected last line: `Imported berlin: 20 places, ...`. Then open `admin.getcitywalk.com/admin/cities` and check that Berlin shows up as a Draft city. If it looks right, continue.

## Step 2: the other five cities (one command each)

```bash
npm run city:import -- ./content-imports/regensburg.json
```

```bash
npm run city:import -- ./content-imports/nuernberg.json
```

```bash
npm run city:import -- ./content-imports/duesseldorf.json
```

```bash
npm run city:import -- ./content-imports/bremen.json
```

```bash
npm run city:import -- ./content-imports/heidelberg.json
```

Expected place counts: Regensburg 20, Nürnberg 20, Düsseldorf 20, Bremen 8, Heidelberg 5.

## After you finish
Close that terminal window (this removes the production address from the shell):

```bash
unset DATABASE_URL
```

## Good to know
- Everything imports as Draft. Nothing is public until you publish it in the admin.
- Running a command twice is safe: it updates, it does not duplicate.
- Next steps per city (photos, audio, review, publishing) are in `PUBLISH-CITIES-PRODUCTION.md`.
