# Mobile over-the-air updates (#502, C6)

Small JavaScript fixes can reach installed CITYWALK apps through `expo-updates`
without a new store review. Native changes still need a new binary.

## How it is set up

| Setting | Value | Effect |
| --- | --- | --- |
| `updates.url` (`mobile/app.json`) | `https://u.expo.dev/<EAS project id>` | Builds only download updates from this EAS project. |
| `runtimeVersion` | `{ "policy": "appVersion" }` | An update only reaches binaries with the same app version, for example 1.0.1. |
| `checkAutomatically` | `ON_LOAD` | The app checks for an update at every cold start. |
| `fallbackToCacheTimeout` | `0` | Start-up never waits for the network: the new update downloads in the background and runs on the **next** cold start. |
| `channel` (`mobile/eas.json`) | Same as the profile name | `store-beta` (TestFlight / internal testing), `production`, `preview` and `christmas-qa` each get only their own updates. |

Binaries built before C6 (the 1.0.0 store build) do not include `expo-updates`
and never receive updates. The first binary that can is the next one built from
`develop`.

## When an update is allowed

Allowed: JS/TS, copy, styles and bundled images in `mobile/src` or `packages/`.

Needs a new binary (new app version): a new or upgraded native dependency, an
Expo SDK change, `app.json`/`app.config.ts` changes that touch native config
(permissions, `infoPlist`, plugins, icons, splash), or anything that changes
`expo prebuild` output.

## Publishing an update

Always use the script. `eas update` builds the bundle on your machine and does
**not** read the `env` block of `eas.json`. A plain `eas update` would fall back
to the development environment and could point store builds at a dev server.

```bash
cd mobile
npm run update:publish -- store-beta --message "Fix German walk times" --dry-run
npm run update:publish -- store-beta --message "Fix German walk times"
```

The script:

- applies the env of the build profile, including `extends`;
- publishes to the profile's own channel with its EAS environment;
- refuses dev-client profiles and an empty message;
- adds the commit to the message;
- refuses uncommitted code in `mobile/` or `packages/` (a dry run only warns).

Publishing needs an Expo login (`npx eas-cli login`) and the owner's approval,
like any release step.

## Order of release

1. Publish to `store-beta`.
2. On a TestFlight or internal-testing device: open the app, close it fully, then open it again. The fix must be visible.
3. Only then publish the same commit to `production`.

## Rollback

Republish the previous good commit to the same channel, or use
`npx eas-cli update:rollback` and choose the channel. Devices switch on their
next cold start after downloading.
