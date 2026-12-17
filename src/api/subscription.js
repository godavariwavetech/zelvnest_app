// Subscription API for the Zel V Nest customer app (backend: public_app).
import { BASE_URL, ENDPOINTS } from './config';

// POST /get_subscription_timeline
//   body: {}
//   Source (public_mainModel.get_subscription_timelineMdl):
//     SELECT id, timeline, interval_days FROM subscription_timeline
//     WHERE d_in = 0 ORDER BY interval_days ASC
//   -> { status: 200, data: [ { id, timeline, interval_days } ] }
// Each row is a delivery frequency; `id` is the timeline_id used when creating
// a subscription (/subscription_order_placed).
export async function getSubscriptionTimeline() {
  console.log('[SUBSCRIPTION] getSubscriptionTimeline -> request');
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSubscriptionTimeline}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] getSubscriptionTimeline -> response', data);

  return Array.isArray(data?.data) ? data.data : [];
}

const createError = (kind, message) => Object.assign(new Error(message), { kind });

// POST /subscription_order_placed
//   body: { customer_id, item_id, timeline_id, tin_type, water_type, delivery_slot,
//           delivery_address, item_price, actualitem_price?, sub_item_count? }
//   Source (public_mainModel.subscription_order_placedMdl): looks up the item +
//   timeline, computes next delivery date, and inserts into subscription_order_list_t.
//   -> { status: 200, data: { id, order_id, subscription_start_date, next_delivery_date,
//        subscription_type, interval_days } }
//      failure { status: 4xx/5xx, msg } with the same HTTP status
//        409 = the same plan is already active for this customer
// Throws on failure. err.kind says which alert to show:
//   'not_applicable' (409) | 'validation' (other 4xx) | 'server' | 'network'
// For the first two, err.message is the backend's own message.
export async function createSubscription(payload) {
  console.log('[SUBSCRIPTION] createSubscription -> request', payload);
  let res;
  try {
    res = await fetch(`${BASE_URL}${ENDPOINTS.subscriptionOrderPlaced}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    throw createError('network', e.message);
  }
  // A crashed server or a proxy can answer with an HTML page instead of JSON.
  const data = await res.json().catch(() => null);
  console.log('[SUBSCRIPTION] createSubscription -> response', res.status, data);

  if (res.ok && data?.data) return data.data;

  const status = res.ok ? data?.status : res.status;
  if (data?.msg && status === 409) throw createError('not_applicable', data.msg);
  if (data?.msg && status >= 400 && status < 500) throw createError('validation', data.msg);
  throw createError('server', data?.msg || `Unexpected response (${res.status})`);
}

// POST /getsubscripitioin_orders
//   body: { customer_id }
//   Source (public_mainModel.getsubscripitioin_ordersMdl):
//     SELECT * FROM subscription_order_list_t WHERE d_in = 0 AND customer_id = ?
//   -> { status: 200, data: [ { id, item_name, tin_type, water_type, subscription_type,
//          delivery_slot, next_delivery_date, item_price, item_image, interval_days,
//          subscription_status, delivery_address, ... } ] }
export async function getSubscriptionOrders(customerId) {
  const payload = { customer_id: customerId };
  console.log('[SUBSCRIPTION] getSubscriptionOrders -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSubscriptionOrders}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] getSubscriptionOrders -> response', data);

  return Array.isArray(data?.data) ? data.data : [];
}

// POST /pause_subscription
//   body: { customer_id, id, pause_days }   (pause_days: 1..7)
//   Source (public_mainModel.pause_subscriptionMdl): validates the subscription is
//   active, is not already paused, and that IST "now" is still before 00:00 IST on
//   next_delivery_date (SUB_PAUSE_CUTOFF_HOURS), then skips pause_days calendar days
//   by pushing next_delivery_date ahead by that many days. Deliveries resume on their
//   own: the dashboard generator only picks rows whose next_delivery_date is due, so
//   no resume call is needed and subscription_status stays 0 throughout.
//   pause_from = first skipped day, pause_until = last skipped day (pause_from + N - 1).
//   -> success { status: 200, data: { next_delivery_date, pause_from, pause_until } }
//      (pause_subscriptionCtrl unwraps the row, so `data` is an object, not an array)
//      failure { status: 4xx/5xx, msg: '...' }  (e.g. "Pause time is over for your
//      next delivery. You can pause only before 12 AM on the delivery date")
// Throws an Error carrying the backend message on failure.
export async function pauseSubscription({ customerId, id, pauseDays }) {
  const payload = { customer_id: customerId, id, pause_days: pauseDays };
  console.log('[SUBSCRIPTION] pauseSubscription -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.pauseSubscription}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] pauseSubscription -> response', data);

  if (data?.status !== 200) {
    throw new Error(data?.msg || 'Could not pause the delivery. Please try again.');
  }
  return data.data; // { next_delivery_date, pause_from, pause_until }
}

// POST /change_subscription   (allowed once per calendar month)
//   body: { customer_id, id, tin_type, water_type, timeline_id, delivery_slot,
//           item_price, actualitem_price? }
//     tin_type:      'Normal' | 'Premium'
//     water_type:    'Normal Water' | 'Cooling Water'
//     delivery_slot: one of the slots from /get_subscription_slots
//     timeline_id:   subscription_timeline.id (delivery frequency)
//   Source (public_mainModel.change_subscriptionMdl): rejects if changed within the
//   last month, else updates tin/water/frequency/slot/price.
//   -> success { status: 200, data: { id, subscription_type, interval_days, last_changed_at } }
//      failure { status: 4xx, msg: '...' }
// Throws an Error carrying the backend message on failure.
export async function changeSubscription({
  customerId, id, tinType, waterType, timelineId, deliverySlot, itemPrice, actualItemPrice,
}) {
  const payload = {
    customer_id: customerId,
    id,
    tin_type: tinType,
    water_type: waterType,
    timeline_id: timelineId,
    delivery_slot: deliverySlot,
    item_price: itemPrice,
    actualitem_price: actualItemPrice ?? itemPrice,
  };
  console.log('[SUBSCRIPTION] changeSubscription -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.changeSubscription}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] changeSubscription -> response', data);

  if (data?.status !== 200) {
    throw new Error(data?.msg || 'Could not change the subscription. Please try again.');
  }
  return data.data; // { id, subscription_type, interval_days, last_changed_at }
}

// POST /getsubscription_history
//   body: { customer_id, id }   (id = subscription_order_list_t.id)
//   Source (public_mainModel.getsubscription_historyMdl): past deliveries from
//   recieved_subscription_order_times_t joined with the subscription.
//   -> { status: 200, data: [ { id, delivery_date, status_text ('Delivered'|'Rejected'|
//        'Scheduled'), tin_type, water_type, delivery_slot, received_item_amount,
//        received_quantity, delivered_at, delivery_boy_name } ] }  (newest first)
export async function getSubscriptionHistory(customerId, id) {
  const payload = { customer_id: customerId, id };
  console.log('[SUBSCRIPTION] getSubscriptionHistory -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSubscriptionHistory}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] getSubscriptionHistory -> response', data);

  return Array.isArray(data?.data) ? data.data : [];
}

// POST /get_subscription_slots
//   body: { location_id, current_slot? }
//   Source (public_mainModel.get_subscription_slotsMdl): the active slots in
//   slot_timings_t. current_slot is added when it is an old fixed slot the
//   subscription may keep.
//   -> { status: 200, data: { slots: ['06PM - 07PM', ...], tin_types: ['Normal', ...],
//        water_types: ['Normal Water', ...], max_pause_days, pause_min_days_before,
//        change_allowed_once_per, book_in_advance_hours } }
// NOTE: `data` here is an OBJECT, not an array (unlike the other calls in this
// file). Returns null when the backend sends nothing usable, so callers can
// show an error state rather than substituting their own option lists.
export async function getSubscriptionSlots(locationId, currentSlot) {
  const payload = { location_id: locationId, current_slot: currentSlot };
  console.log('[SUBSCRIPTION] getSubscriptionSlots -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getSubscriptionSlots}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[SUBSCRIPTION] getSubscriptionSlots -> response', data);

  const cfg = data?.data;
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return null;
  return {
    slots: Array.isArray(cfg.slots) ? cfg.slots : [],
    tinTypes: Array.isArray(cfg.tin_types) ? cfg.tin_types : [],
    waterTypes: Array.isArray(cfg.water_types) ? cfg.water_types : [],
    maxPauseDays: Number(cfg.max_pause_days) || 0,
    pauseMinDaysBefore: Number(cfg.pause_min_days_before) || 0,
    changeAllowedOncePer: cfg.change_allowed_once_per || '',
    bookInAdvanceHours: Number(cfg.book_in_advance_hours) || 0,
  };
}
