# Release 1.0.1: CITYWALK mobile (#503, C7)

Scope: iOS and Android app 1.0.1 with C1, C2, C4, C5 and C6. C3 (#499) is not in this release; it waits for A3 (#487) and A4 (#488).

This page is a checklist. It does not authorize any build, submission or store change: each step marked **owner** needs the owner's explicit go.

## What is in 1.0.1

| Ticket | PR | Change |
| --- | --- | --- |
| C1 #497 | #541 | QR and campaign links open the right stop or walk instead of "content unavailable". |
| C2 #498 | #542 | Narration keeps playing with the screen locked; lock-screen and full player controls. |
| C4 #500 | #543 | Walk planner: valid default return time, field errors, stop count scaled to duration. Also on `develop` since 1.0.0: #530, selected places in a walkable order. |
| C5 #501 | #544 | Logo, Lübeck first, units per locale, localized iOS permission texts, large text, direct entry after Welcome. |
| C6 #502 | #545 | `expo-updates`: JS-only fixes without a store release (see [MOBILE-OTA-UPDATES.md](./MOBILE-OTA-UPDATES.md)). |

## Before building

- [ ] `develop` is green in CI at the release commit.
- [ ] `mobile/app.json` version is `1.0.1` (this PR). Build numbers come from EAS (`appVersionSource: remote`, `autoIncrement`): expected iOS build **33** and Android versionCode **12**. Check them in the EAS build page before submitting.
- [ ] No Worker deploy or migration is needed. The app uses only API routes already in Production. Checked 2026-12-18: `/api/guide`, `/api/account/*`, `/api/commerce/*`, `/api/analytics/marketing-funnel` and the public content routes. `/api/dev/editorial-preview` runs in development builds only.
- [ ] C0 (#496) is still open. Confirm that is acceptable for this release, since 1.0.1 is built from `develop`, not from the 1.0.0 snapshot.

## Build and internal test (owner)

The `store-beta` profile extends `production`: production API, direct store billing disabled, City Pass purchase through RevenueCat on, Google and Apple sign-in on, OTA channel `store-beta`. The `production` profile keeps City Pass purchase off until the purchase test passes.

The build needs `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` (`appl_…`) and `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` (`goog_…`) in the EAS **production** environment. These are RevenueCat's public app keys. The build stops if one is missing. Never use an `sk_` key.

```bash
cd mobile
npx eas-cli build --platform all --profile store-beta
npx eas-cli submit --platform ios --profile store-beta --latest
npx eas-cli submit --platform android --profile store-beta --latest
```

Android `store-beta` submits to the **internal** track as a draft (`eas.json`). The ticket names a closed test: promote the release from internal testing to the closed track in Play Console if that is still the plan.

## Device acceptance

Record iOS and Android separately, with device, OS version, build number and date.

| Check | iOS | Android |
| --- | --- | --- |
| C1: scanning a printed stop QR and a walk QR opens that stop or walk (app installed; also app not running) | ☐ | ☐ |
| C2: narration keeps playing with the screen locked; lock-screen play/pause and seek back/forward work; VoiceOver/TalkBack read every player control | ☐ | ☐ |
| C4: accepting all planner defaults builds a valid walk; 30 min vs 3 h give fewer vs more stops; selected places keep a walkable order | ☐ | ☐ |
| C5: Welcome → Home directly; Lübeck first; DE and EN; normal and largest text size (no words cut mid-letter, tab bar on one line); German location prompt | ☐ | ☐ |
| C5: distances and times in the device language ("2,3 km" / "115 Min." in German) | ☐ | ☐ |
| C6: OTA on the internal build (below) | ☐ | ☐ |
| City Pass: store price shown, test purchase by an account in `COMMERCE_REVENUECAT_SANDBOX_USER_IDS` opens for 72 hours, end date shown on the profile, restore works, an account not on the list stays locked | ☐ | ☐ |
| Smoke: sign in and out, save a walk, delete-account page opens, no crash on cold start offline | ☐ | ☐ |

### OTA acceptance (C6, owner)

1. Install the `store-beta` build from TestFlight / internal testing and open it once.
2. Make a visible JS-only change on a branch, commit, then run `npm run update:publish -- store-beta --message "OTA acceptance"`.
3. Fully close the app, open it, close it again and open it. The change is visible with no new binary.
4. Publish the unchanged release commit again to `store-beta` (or `npx eas-cli update:rollback`) so testers return to the release code.

## Store submission (owner)

- [ ] Release notes (below) in App Store Connect and Play Console, DE and EN.
- [ ] iOS: submit build 33 for review; release manually after approval.
- [ ] Android: promote the same versionCode 12 to production, staged rollout if wanted.
- [ ] After release, publish OTA updates to the `production` channel only for JS-only fixes and only after they passed on `store-beta`.

### Release notes

**Deutsch**

- QR-Codes an Stationen und Touren öffnen jetzt direkt die richtige Station oder Tour.
- Die Audioführung läuft weiter, wenn der Bildschirm gesperrt ist, mit Steuerung auf dem Sperrbildschirm.
- Der Tourplaner erstellt mit den Standardwerten immer eine gültige Tour und passt die Zahl der Stationen an die Dauer an.
- Bessere Darstellung bei großer Schrift, Entfernungen und Zeiten im Format deines Landes und viele kleine Verbesserungen.

**English**

- QR codes at stops and walks now open the right stop or walk directly.
- Audio narration keeps playing when your screen is locked, with lock-screen controls.
- The walk planner always builds a valid walk from its defaults and matches the number of stops to the time you have.
- Better layout with large text, distances and times in your region's format, and many small fixes.

## Rollback

A store binary cannot be rolled back. If 1.0.1 has a JS-level problem, publish a fix or the previous good commit to the `production` channel through `npm run update:publish` (see [MOBILE-OTA-UPDATES.md](./MOBILE-OTA-UPDATES.md)). On Android, a staged rollout can be halted in Play Console. Native problems need 1.0.2.
