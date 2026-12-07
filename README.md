# Bachat: personal SMS expense tracker (Android)

A private, sideloaded Android app that reads Nabil Bank transaction alerts
(`NABIL_ALERT`) as they arrive, parses them on the phone, and keeps a local
record of income and expenses. There's no backend, account, analytics or AI. Release
builds have **no internet permission**.

- Expo SDK 58 (dev build, Expo Router), React Native 0.88, TypeScript
- Kotlin module `modules/sms-inbox`: SMS receiver, durable native inbox,
  headless-JS hand-off, home-screen widget
- SQLite via `expo-sqlite` + Drizzle ORM (`drizzle/` migrations)
- Parser: `src/parser/nabil.ts`. Only confirmed formats; everything else goes to *Needs review*

## Develop

```sh
pnpm install
pnpm verify                 # tsc + vitest + expo lint
pnpm android                # dev build on a USB-connected phone (needs JDK 17 + Android SDK)
pnpm db:generate            # after editing src/db/schema.ts
```

If your shell doesn't load `~/.zshrc`, prefix Android commands with
`ANDROID_HOME=~/Library/Android/sdk JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home`.

## Release build

Signing uses a private key **outside the repo**:

```
~/.android-keys/bachat-release.jks          # the key
~/.android-keys/bachat-signing.properties   # storeFile / passwords / alias
```

`plugins/with-release-hardening.js` wires these into release builds and strips
network permissions. Without the properties file, the release APK is left
unsigned rather than signed with the public debug key.

```sh
npx expo prebuild -p android
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
# -> android/app/build/outputs/apk/release/app-release.apk
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

> **Back up `~/.android-keys/` somewhere safe and private** (password manager or
> encrypted drive). Android only installs an update over the app if it is signed
> with the same key. Losing the key means uninstalling, which **deletes all data**.

## Updating without losing data

1. Bump `expo.android.versionCode` (and `version`) in `app.json`.
2. Build the release APK as above, with the same key.
3. `adb install -r app-release.apk`, or copy the APK to the phone and open it.
   The database is kept, and pending schema migrations run on the next launch.

Never install a **debug** build over the release app (or the reverse): the
signatures differ, Android refuses the update, and uninstalling erases data. If
you must switch, export a CSV first (Settings → Export CSV).

## Phone setup (OnePlus / OxygenOS)

- Settings → *Allow SMS access*. If it's greyed out, App info → ⋮ → *Allow restricted settings*.
- *Stop optimizing* battery, and in App info → Battery usage allow background
  activity and auto-launch, so SMS are captured while the app is closed.
- Don't **force stop** the app: Android then blocks SMS delivery to it until it's opened again.
- Optional: Settings → *App lock* (fingerprint / PIN).
- Widget: long-press the home screen → Widgets → Expenses.

## Privacy notes

- All data stays in the app's private storage. Android Auto Backup is disabled.
- Logs contain only exception class names, never SMS text, amounts or senders.
- CSV exports contain amounts and descriptions (not raw SMS). Share them carefully.
- The widget shows this month's totals on the home screen.
- Test fixtures (`src/parser/__fixtures__`) must stay redacted.
