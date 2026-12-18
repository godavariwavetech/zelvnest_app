# iOS TestFlight pipeline

`.github/workflows/ios-testflight.yml` builds the app on a GitHub Mac with fastlane
(`ios/fastlane/Fastfile`, lane `beta`) and uploads it to TestFlight. It runs on every
push to `ios-deployment`, or from GitHub > Actions > iOS TestFlight > Run workflow.

Until everything below is in place it only checks that the app compiles, and the run
shows a warning naming what is missing.

The build number is set automatically (latest TestFlight build + 1). Change the app
version (`MARKETING_VERSION` in the Xcode project, now 1.0) for each new release.

## One-time setup in Apple and Firebase

1. developer.apple.com > Identifiers: register `com.zelvnest` with **Push Notifications** on.
2. App Store Connect > My Apps > + > New App: create the app with bundle ID `com.zelvnest`.
3. developer.apple.com > Keys: create an **APNs** key (`.p8`). In Firebase project
   `zelvnest-585ee` > Project settings > Cloud Messaging, upload it for the iOS app.
   Without it iPhones receive no notifications.
4. Firebase > Project settings > Add app > iOS, bundle ID `com.zelvnest`. Download
   `GoogleService-Info.plist` and commit it as `ios/zelvnest/GoogleService-Info.plist`.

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

The App Store Connect API key and the APNs key are two different `.p8` files.
The provisioning profile is created automatically.

## iOS differences from Android

- Maps use Apple Maps. Firebase requires dynamic frameworks here, which the Google Maps
  iOS pod does not support.
- "Rate" and "Share" in Settings are hidden because they link to the Play Store. Add the
  App Store link once the app has one.
