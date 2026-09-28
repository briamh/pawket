# Pawket app

The real Pawket app for iPhone and Android: **Expo (React Native) + Supabase**.
The web mockup in `../mockup` is the design reference; the database lives in `../supabase`.

## Run it

```bash
npm install
npm run web                  # quick look in a browser
npx expo run:ios             # development build in the iOS Simulator (needs Xcode + CocoaPods)
npx expo run:android         # development build on Android (needs Android Studio)
```

The app needs a development build (not Expo Go) because it uses native settings
such as the App Group that the future iPhone widget will share data through.

## Offline and sync

Entries, categories and accounts live in a SQLite database on the phone, so
logging works with no signal. Every change is queued and uploaded to Supabase,
and changes from other devices are downloaded (see `src/db/sync.tsx`). On web,
SQLite runs as WebAssembly, which is why `metro.config.js` adds cross-origin
isolation headers.

## Settings

Copy `.env.example` to `.env`. It holds the Supabase project URL and the
**publishable** key, which is safe to ship in an app because row-level security
protects every table. Never put a secret or service-role key in this app.

## Where things are

| Path | What |
| --- | --- |
| `src/app/` | Screens (Expo Router): the yard, tabs, and the add-entry sheet |
| `src/components/` | Shared UI: tab bar, headers, badges |
| `src/db/` | The phone's own database (SQLite), ledger actions, and two-way sync with Supabase |
| `src/lib/` | Supabase client, guest sign-in, money helpers, art index |
| `src/theme/` | Colors, fonts and shapes from the mockup |
| `assets/art/` | Art exported by `../scripts/export_app_assets.py` |
| `eas.json` | Cloud build profiles (development, preview, production) |

## Checks

```bash
npx tsc --noEmit   # types
npx expo lint      # lint
npx expo-doctor    # Expo config and dependency health
npm test           # unit tests (money math)
```
