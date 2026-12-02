// Reverse-geocoding via the Google Geocoding API.
//
// Turns raw device GPS coordinates (from "Turn on Device Location") into a
// human-readable street address, so it can be saved as the customer's delivery
// address and shown on the Home header. Requires the "Geocoding API" to be
// enabled for GOOGLE_MAPS_API_KEY in the Google Cloud console.
import { GOOGLE_MAPS_API_KEY } from './config';

const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';

// Pull a single address component (e.g. 'postal_code') out of a result row.
function component(result, type, short = false) {
  const comp = result?.address_components?.find(c => c.types?.includes(type));
  if (!comp) return '';
  return short ? comp.short_name : comp.long_name;
}

// Reverse-geocode { latitude, longitude } into an address.
// Returns { formattedAddress, pincode, city } or null if nothing resolves.
export async function reverseGeocode(latitude, longitude) {
  const url = `${GEOCODE_URL}?latlng=${latitude},${longitude}&key=${GOOGLE_MAPS_API_KEY}`;
  console.log('[GEOCODE] reverseGeocode -> request', latitude, longitude);
  const res = await fetch(url);
  const data = await res.json();
  console.log('[GEOCODE] reverseGeocode -> status', data?.status);

  if (data?.status !== 'OK' || !Array.isArray(data.results) || !data.results.length) {
    // OVER_QUERY_LIMIT / REQUEST_DENIED (key not enabled) / ZERO_RESULTS all land here.
    if (data?.error_message) console.log('[GEOCODE] error:', data.error_message);
    return null;
  }

  const result = data.results[0];
  return {
    formattedAddress: result.formatted_address || '',
    pincode: component(result, 'postal_code'),
    city:
      component(result, 'locality') ||
      component(result, 'administrative_area_level_2'),
  };
}
