// Notifications API (backend: public_app).
import { BASE_URL, ENDPOINTS, DEFAULT_LOCATION_ID } from './config';

async function post(endpoint, payload, tag) {
  console.log(`[NOTIFICATIONS] ${tag} -> request`, payload);
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  console.log(`[NOTIFICATIONS] ${tag} -> response`, json);
  return json;
}

// POST /getcustomernotifications  body: { customer_id, limit, offset }
//   -> { status: 200, data: [ ...notifications ] }
export async function getCustomerNotifications(customerId, limit = 50, offset = 0) {
  const json = await post(
    ENDPOINTS.getCustomerNotifications,
    { customer_id: Number(customerId), limit, offset },
    'getCustomerNotifications',
  );
  if (json?.status !== 200) throw new Error(json?.msg || 'Could not load notifications');
  return Array.isArray(json.data) ? json.data : [];
}

// POST /getunreadnotificationcount  body: { customer_id } -> { data: { unread_count } }
export async function getUnreadNotificationCount(customerId) {
  const json = await post(
    ENDPOINTS.getUnreadNotificationCount,
    { customer_id: Number(customerId) },
    'getUnreadNotificationCount',
  );
  return json?.status === 200 ? Number(json?.data?.unread_count) || 0 : 0;
}

// POST /markcustomernotificationsread  body: { customer_id, id? } (no id = mark all)
export async function markNotificationsRead(customerId, id) {
  const payload = { customer_id: Number(customerId) };
  if (id != null) payload.id = id;
  return post(ENDPOINTS.markCustomerNotificationsRead, payload, 'markNotificationsRead');
}

// POST /deletecustomernotifications  body: { customer_id, id? } (no id = clear all)
export async function deleteNotifications(customerId, id) {
  const payload = { customer_id: Number(customerId) };
  if (id != null) payload.id = id;
  const json = await post(ENDPOINTS.deleteCustomerNotifications, payload, 'deleteNotifications');
  if (json?.status !== 200) throw new Error(json?.msg || 'Could not clear notifications');
  return json;
}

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
