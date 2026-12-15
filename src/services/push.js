// Push notifications service.
//
// App.tsx and index.js import this module, but the Firebase messaging packages
// (@react-native-firebase/app + @react-native-firebase/messaging) are not
// installed yet, so every export here is a safe no-op. Push must never block the
// app, so callers can use these unconditionally.
//
// To enable real push later:
//   1. npm i @react-native-firebase/app @react-native-firebase/messaging
//   2. Rebuild the Android app (google-services.json + the gradle plugin are already wired).
//   3. Replace these stubs: get the FCM token with messaging().getToken() and POST it
//      to ENDPOINTS.postPlayerId ({ user_id, player_id }), listen with
//      messaging().onMessage / onTokenRefresh, and call
//      messaging().setBackgroundMessageHandler in registerBackgroundHandler.

/** Called once from index.js, outside the component tree. */
export function registerBackgroundHandler() {}

/** Registers this device's push token against the signed-in customer. */
export async function registerDevice(_customerId) {}

/** Starts foreground push listeners; returns a cleanup function. */
export function startPushListeners(_customerId) {
  return () => {};
}
