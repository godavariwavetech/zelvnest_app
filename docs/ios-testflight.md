# iOS TestFlight pipeline

`.github/workflows/ios-testflight.yml` builds the app on a GitHub Mac with fastlane
(`ios/fastlane/Fastfile`, lane `beta`) and uploads it to TestFlight. It runs on every
push to `ios-deployment`, or from GitHub > Actions > iOS TestFlight > Run workflow.

Until everything below is in place it only checks that the app builds and opens in a
simulator, and the run shows a warning naming what is missing.

The build number is set automatically (latest TestFlight build + 1). Change the app
version (`MARKETING_VERSION` in the Xcode project, now 1.0) for each new release.

## One-time setup in Apple

1. developer.apple.com > Identifiers: register `com.zelvnest`.
2. App Store Connect > My Apps > + > New App: create the app with bundle ID `com.zelvnest`.

## Repo secrets

GitHub > Settings > Secrets and variables > Actions.

| Secret | What it is |
|---|---|
| `APPLE_TEAM_ID` | 10-character team ID (developer.apple.com > Membership details) |
| `ASC_KEY_ID` | App Store Connect API key ID (Users and Access > Integrations, **App Manager** or Admin role) |
| `ASC_ISSUER_ID` | Issuer ID shown above the key list |
| `ASC_KEY_P8_BASE64` | That key's `AuthKey_XXXX.p8` file, base64 |
| `IOS_DIST_CERT_P12_BASE64` | **Apple Distribution** certificate with its private key, `.p12`, base64. One certificate works for every app in the same Apple team |
| `IOS_DIST_CERT_PASSWORD` | Password of the `.p12` (must not be empty) |

The provisioning profile is created automatically.

## iOS differences from Android

- Maps use Apple Maps. Firebase requires dynamic frameworks here, which the Google Maps
  iOS pod does not support.
- "Rate" and "Share" in Settings are hidden because they link to the Play Store. Add the
  App Store link once the app has one.
- Push notifications are off on iOS for now; Android is unchanged.

## Turning on iOS push later

1. developer.apple.com: enable **Push Notifications** for `com.zelvnest`, and create an
   **APNs** key (`.p8`, not the App Store Connect API key).
2. Firebase project `zelvnest-585ee`: add an iOS app with bundle ID `com.zelvnest`, upload
   the APNs key under Cloud Messaging, and commit the downloaded file as
   `ios/zelvnest/GoogleService-Info.plist` (the build already picks it up).
3. Revert the commit "Turn off push notifications on iOS for now" where it touches
   `push.js`, `firebase.json`, `Info.plist`, the entitlements file and the Xcode project.
4. The backend must send a visible title and body for iOS. iPhones do not reliably show
   data-only messages when the app is closed.
