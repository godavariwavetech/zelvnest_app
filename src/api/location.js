// Location API for the Zel V Nest customer app (backend: public_app).
// Base URL / endpoints live in ./config.js
import { BASE_URL, ENDPOINTS, resolveImageUrl } from './config';

// POST /getuserlocation
//   body: { location_latitude, location_longitude }
//   The backend runs a haversine against location_tbl and returns the nearest
//   serviceable location within its maximum_delivery_service_km.
//   -> status 200 + data:[{ id, location_name, location_image, location_latitude,
//        location_longitude, maximum_delivery_service_km, distance }]
//   -> status 300 + data:[]  (device is outside every serviceable area)
// Returns the resolved location row, or null when out of service area.
export async function getUserLocation(latitude, longitude) {
  const payload = { location_latitude: latitude, location_longitude: longitude };
  console.log('[LOCATION] getUserLocation -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getUserLocation}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[LOCATION] getUserLocation -> response', data);

  if (data?.status === 200 && Array.isArray(data.data) && data.data.length) {
    const loc = data.data[0];
    return { ...loc, location_image: resolveImageUrl(loc.location_image) };
  }
  return null; // 300 / empty = no serviceable location for these coordinates
}
