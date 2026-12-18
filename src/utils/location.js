// Device-location helpers: OS permission prompt, GPS-service enable prompt, and
// a one-shot position read.
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

// Ask the OS for foreground location permission.
// On Android this shows the system dialog ("While using the app" / "Only this
// time" / "Don't allow"). Returns true when the user allows (either option).
export async function requestLocationPermission() {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Allow Zel V Nest to access your location?',
        message:
          'We use your location to show nearby stores and give you faster, accurate delivery.',
        buttonPositive: 'Allow',
        buttonNegative: "Don't allow",
      },
    );
    console.log('[LOCATION] permission result:', result);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  // iOS: the native prompt is triggered by Geolocation itself.
  return new Promise(resolve => {
    Geolocation.requestAuthorization(
      () => resolve(true),
      () => resolve(false),
    );
  });
}

// Make sure the device's location service (GPS) is switched ON. On Android, if
// it's off this shows the system "turn on location" dialog (same one Google Maps
// uses) and enables it in place. Returns false if the user declines.
export async function ensureLocationEnabled() {
  if (Platform.OS !== 'android') return true;
  try {
    // Android only: merely importing this module throws on iOS, so load it here.
    const {
      promptForEnableLocationIfNeeded,
      isLocationEnabled,
    } = require('react-native-android-location-enabler');
    if (await isLocationEnabled()) return true;
    const result = await promptForEnableLocationIfNeeded({
      interval: 10000,
      waitForAccurate: false,
    });
    console.log('[LOCATION] enable result:', result);
    return result === 'enabled' || result === 'already-enabled';
  } catch (e) {
    // User tapped "No thanks" on the turn-on-location dialog, or it failed.
    console.log('[LOCATION] ensureLocationEnabled error:', e.message);
    return false;
  }
}

// Read the current device coordinates once. Tries high accuracy first, then
// falls back to a looser read so a cold GPS fix doesn't hard-fail.
export function getCurrentPosition() {
  const read = opts =>
    new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        pos => {
          const { latitude, longitude } = pos.coords;
          console.log('[LOCATION] coords:', latitude, longitude);
          resolve({ latitude, longitude });
        },
        err => {
          console.log('[LOCATION] getCurrentPosition error:', err.code, err.message);
          reject(err);
        },
        opts,
      );
    });

  return read({ enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }).catch(() =>
    read({ enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 }),
  );
}
