// Notifications API (backend: public_app).
import { BASE_URL, ENDPOINTS, DEFAULT_LOCATION_ID } from './config';

// POST /notificationslist
//   body: { location_id }
//   -> { status: 200, data: [ { id, notification_title, notification_description } ] }
export async function getNotifications(locationId = DEFAULT_LOCATION_ID) {
  const payload = { location_id: locationId };
  console.log('[NOTIFICATIONS] getNotifications -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.notificationsList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[NOTIFICATIONS] getNotifications -> response', data);
  return Array.isArray(data?.data) ? data.data : [];
}
