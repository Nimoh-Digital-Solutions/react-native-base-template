# React Native Base Template

Production-ready Expo (React Native) app template with authentication, navigation, and shared cross-platform code.

## Features

- **Expo SDK 54** with New Architecture enabled
- **Authentication** — Email/password, two-factor codes, Google Sign-In (optional), forgot password, email verification
- **Navigation** — React Navigation 7 (native stack + bottom tabs)
- **State Management** — Zustand (auth + theme stores), TanStack Query v5, kept in encrypted MMKV storage for offline use and cleared at sign-out
- **Networking** — Axios with automatic token refresh, a queue for changes made offline, live updates over a WebSocket
- **Push notifications** — Registered with the backend when the user turns them on in the settings
- **Security** — Tokens in SecureStore on this device only, lock with fingerprint, face or device code, certificate pinning (optional), Sentry error tracking
- **Theming** — Light and dark, follows the phone
- **i18n** — i18next with English, French, and Dutch
- **Shared Code** — `packages/shared/` with TypeScript types and Zod schemas consumed by both web and mobile via `@shared/*` alias
- **Testing** — Jest + React Native Testing Library

## Structure

```
├── assets/                  # App icons and splash screen
├── packages/shared/         # Cross-platform types, schemas, i18n
│   └── src/
│       ├── types/           # TypeScript interfaces
│       ├── schemas/         # Zod validation schemas
│       ├── i18n/            # Translation JSON files
│       ├── constants/       # Shared constants
│       └── utils/           # Shared utilities
├── src/
│   ├── App.tsx              # Root component with providers
│   ├── components/          # Shared UI components
│   ├── constants/           # Theme tokens (colors, typography, spacing)
│   ├── features/auth/       # Authentication feature
│   │   ├── api/             # API calls
│   │   ├── components/      # Auth UI components
│   │   ├── hooks/           # Auth mutations/queries
│   │   ├── screens/         # Auth screens
│   │   └── stores/          # Zustand auth store
│   ├── hooks/               # App-wide hooks
│   ├── lib/                 # Utility modules
│   ├── navigation/          # React Navigation config
│   ├── services/            # HTTP, WebSocket, gate components
│   └── stores/              # App-wide Zustand stores
├── app.json                 # Expo config
├── eas.json                 # EAS Build profiles
└── package.json
```

## Quick Start

```bash
cp .env.example .env   # the address of your backend
yarn install
yarn ios               # or: yarn android. Builds the app the first time
yarn start             # later on
```

On an Android emulator, `localhost` is the emulator itself: use `http://10.0.2.2:8000/api/v1`.
On a real phone, use the address of your computer in your network.

## Before you release

Set the real `https://` address of your backend in `eas.json`, for `preview` and
`production`. `yarn check-env production` says whether it is ready. The build and update
commands below run it first, so that no release calls `localhost`.

Production builds upload source maps to Sentry. Set `SENTRY_ORG`, `SENTRY_PROJECT` and
`SENTRY_AUTH_TOKEN` in EAS, or `SENTRY_DISABLE_AUTO_UPLOAD` to `true` in the `production`
profile when you don't use Sentry.

## Working with the backend

Made for [nimoh-be-django-base](https://github.com/Nimoh-Digital-Solutions/be-django-base) 0.12 or later.

- Set `MOBILE_APP_SCHEME` in the backend to the `scheme` in `app.json`. The link in the
  verification email then opens the app.
- For Google sign-in, add your client IDs to `GOOGLE_MOBILE_CLIENT_IDS` in the backend.
- Receive live updates with `useUserEvents((event) => …)`. The backend sends them with
  `send_user_event()`.
- A push notification opens a screen when its `data` has a `url`, such as `myapp://settings`.
- Send changes that may wait for a connection with `enqueueMutation()`.

## Google Sign-In Setup (Optional)

Google Sign-In is lazy-loaded and only activates when configured:

1. Create OAuth credentials in Google Cloud Console
2. Set environment variables:
   ```
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your-web-client-id
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-ios-client-id
   ```
3. Add `GoogleService-Info.plist` (iOS) and `google-services.json` (Android) to native projects
4. Add the Google Sign-In plugin to `app.json`:
   ```json
   ["@react-native-google-signin/google-signin", {
     "iosUrlScheme": "com.googleusercontent.apps.YOUR_IOS_CLIENT_ID"
   }]
   ```

When env vars are not set, the Google button is hidden automatically.

## Certificate pinning (optional)

With pinning, the app only accepts certificates with a public key that you chose. Without
a new version of the app you can't change the keys, so **the app stops working for everybody
when the server gets a different key**. Only use it when you control the server's keys.

1. Get the hash of the key of your server:
   ```bash
   openssl s_client -servername api.example.com -connect api.example.com:443 </dev/null \
     | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der \
     | openssl dgst -sha256 -binary | openssl enc -base64
   ```
2. Make a second key, keep it safe, and get its hash. You need it when you lose the first one.
3. Add both to the `production` profile in `eas.json`:
   `"EXPO_PUBLIC_SSL_PINS": "[\"first=\",\"second=\"]"`

If pinning can't start, the app makes no requests. It covers normal requests, not the
WebSocket, and it is off in development.

## Commands

| Command | Description |
|---------|-------------|
| `yarn start` | Start Expo dev server |
| `yarn ios` | Run on iOS simulator |
| `yarn android` | Run on Android emulator |
| `yarn type-check` | TypeScript check |
| `yarn lint` | ESLint |
| `yarn test` | Run Jest tests |
| `yarn prebuild` | Generate native projects |
| `yarn check-env production` | Check the settings of a build profile |
| `yarn build:ios`, `yarn build:android` | Development build for a phone. Add `:preview` or `:prod` for the others |
| `yarn update:staging "message"`, `yarn update:production "message"` | Send new code to installed apps |

## Tokenization

When scaffolded by `create-tast-mobile-app`, these tokens are replaced:

| Token | Description |
|-------|-------------|
| `{{PROJECT_NAME}}` | Package name (kebab-case) |
| `{{PROJECT_SLUG}}` | App slug (no hyphens) |
| `{{BUNDLE_ID}}` | iOS bundle ID / Android package |
| `{{API_URL}}` | Backend API base URL |
| `{{EAS_PROJECT_ID}}` | EAS project UUID |
| `{{PORT_OFFSET}}` | Port offset for dev URLs |

## License

MIT
