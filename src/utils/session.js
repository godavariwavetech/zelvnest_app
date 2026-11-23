// Lightweight session persistence for the Zel V Nest app.
//
// Stores the small bit of app state that must survive an app restart: the
// signed-in customer and the resolved delivery location. This lets a returning
// (still logged-in) user land straight on the Home screen instead of re-running
// login / location. Onboarding is intentionally NOT persisted, so a logged-out
// user always sees the intro slides again.
//
// Backed by AsyncStorage (a native module) — the whole snapshot is kept under a
// single key as JSON.
import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_KEY = '@zelvnest/session';

// Load the persisted session, or null if nothing is stored / it can't be read.
export async function loadSession() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.log('[SESSION] load error:', e?.message);
    return null;
  }
}

// Persist the given session snapshot ({ loggedIn, customer, location, locationSet }).
export async function saveSession(session) {
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {
    console.log('[SESSION] save error:', e?.message);
  }
}

// Remove the persisted session (used on logout / account deletion).
export async function clearSession() {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch (e) {
    console.log('[SESSION] clear error:', e?.message);
  }
}
