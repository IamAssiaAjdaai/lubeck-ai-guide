# Working on the CITYWALK mobile app yourself

## Where things live (all under `mobile/src`)
- `app/` – one file = one screen. `app/index.tsx` start, `app/city/[citySlug]/index.tsx` city page, `app/saved.tsx` Merkliste, `app/profile.tsx` profile.
- `components/NativeChrome.tsx` – the bottom bar. `components/ui.tsx` – shared Screen, buttons, text.
- `lib/locationFirstCopy.ts` – texts of the location question and tab names (7 languages).
- `design/tokens.ts` – colours, spacing. Change a colour there once, it changes everywhere.

## Change something
1. Branch: `git checkout -b my-change` (never work on `main`).
2. Edit the file. Texts: always edit all 7 languages (en, de, ar, da, es, nl, sv).
3. Test in the simulator (below), then run the checks.

## See it on the iPhone simulator
```bash
cd mobile
EXPO_PUBLIC_CITYWALK_API_ORIGIN=https://getcitywalk.com npx expo start --dev-client --port 8081 --scheme citywalk
```
Open the dev app `com.citywalk.app.dev` in the simulator. Edits reload by themselves.
To fake a location: Simulator menu → Features → Location → Custom (Lübeck 53.8655, 10.6866; Düsseldorf 51.2277, 6.7735).
To see the first-launch question again: delete the app from the simulator and reinstall.

## Check before you commit (from `mobile/`)
```bash
npx tsc --noEmit
npm run lint
npx vitest run
```
All three must be clean. A failing test about a text or button usually means you changed it on purpose: update the test.

## Rules
Local commits are fine. Push, deploy, database and production changes only with the owner's approval. Never commit `.env` files, keys or passwords.
