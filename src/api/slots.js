// Delivery-slot API for the Zel V Nest customer app (backend: public_app).
import { BASE_URL, ENDPOINTS } from './config';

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
