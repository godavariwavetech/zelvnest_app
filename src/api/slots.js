// Delivery-slot API for the Zel V Nest customer app (backend: public_app).
import { BASE_URL, ENDPOINTS } from './config';

// GET /getsubscriptionterms
//   -> { status, data: [ ... ] } — the notes/terms shown under the delivery slots.
// The row shape isn't fixed, so each entry may be a string or an object; we pull
// out the first text-like field and return a plain array of strings.
export async function getSubscriptionTerms() {
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSubscriptionTerms}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  console.log('[SLOTS] getSubscriptionTerms -> http status', res.status);
  const text = await res.text();
  console.log('[SLOTS] getSubscriptionTerms -> raw body', text);
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (e) {
    console.log('[SLOTS] getSubscriptionTerms -> not JSON:', e.message);
  }
  console.log('[SLOTS] getSubscriptionTerms -> api status', json?.status, 'data', json?.data);

  const raw = json?.data ?? json?.terms ?? json;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const textOf = row => {
    if (typeof row === 'string') return row;
    if (!row || typeof row !== 'object') return '';
    const key = ['terms', 'term', 'description', 'note', 'notes', 'content', 'text', 'message', 'title']
      .find(k => typeof row[k] === 'string' && row[k].trim());
    return key ? row[key] : '';
  };
  return rows.map(textOf).map(t => t.trim()).filter(Boolean);
}

// POST /getslot_booking
//   body: { location_id }
//   Source (public_mainModel.getslot_bookingMdl):
//     SELECT slot_timings, end_time, ... FROM slot_timings_t
//     WHERE d_in = 0 AND location_id = 1 AND <end datetime today> > NOW()
//   -> { status: 200, data: [ { slot_timings, end_time, slot_timing } ] }
// Returns only the slots still upcoming today (a past slot can't be booked).
export async function getDeliverySlots(locationId = 1) {
  const payload = { location_id: locationId };
  console.log('[SLOTS] getDeliverySlots -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSlotBooking}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SLOTS] getDeliverySlots -> response', data);

  return Array.isArray(data?.data) ? data.data : [];
}
