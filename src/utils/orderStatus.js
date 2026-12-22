// Order status helpers shared by the order list and the order details screen.
//
// order_lst_t.order_status codes known to the app:
//   0 = placed (the only state /cancleorder accepts), 1 = accepted by the store,
//   4 = cancelled (written by /cancleorder), 7 = awaiting payment (hidden by the API).
// The delivery app writes 2 (picked up, deliveryboy_pickup_time) and 3 (delivered).
// Older rows used 5 for cancelled, so that is still read as cancelled. Milestone
// timestamps (accept_order_date_time, order_deliverd_date_time, ...) take
// precedence over the code, because they are what the backend records as the
// order moves.

const has = v => v != null && v !== '' && v !== '0000-00-00 00:00:00';

const pickupTime = o => o.deliveryboy_pickup_time || o.order_pickup_date_time || o.pickup_order_date_time || o.out_for_delivery_date_time;
const rejectTime = o => o.reject_order_date_time || o.order_reject_date_time;

export const CANCEL_WINDOW_HINT =
  'You can cancel until the store accepts your order.';

/** Readable status: Placed | Accepted | Out for delivery | Delivered | Cancelled | Rejected. */
export const statusLabel = order => {
  const o = order || {};
  const code = Number(o.order_status);
  if (has(o.order_deliverd_date_time) || code === 3) return 'Delivered';
  if (code === 4 || code === 5 || has(o.order_cancel_msg)) return 'Cancelled';
  if (has(rejectTime(o)) || has(o.order_reject_msg)) return 'Rejected';
  if (has(pickupTime(o)) || code === 2) return 'Out for delivery';
  // 8 = a delivery partner accepted it (delivery_accepted_date_time); the vendor's
  // accept writes only order_status 1, with no timestamp.
  if (code === 1 || code === 8 || has(o.accept_order_date_time) || has(o.delivery_accepted_date_time)) return 'Accepted';
  return 'Placed';
};

/** The backend only cancels while the order is still at status 0. */
export const isCancellable = order =>
  !!order && statusLabel(order) === 'Placed' && (Number(order.order_status) || 0) === 0;

/** True once the order will not move again (stop polling). */
export const isTerminal = order => {
  if (!order) return false;
  const s = statusLabel(order);
  return s === 'Delivered' || s === 'Cancelled' || s === 'Rejected';
};

const FLOW = ['Placed', 'Accepted', 'Out for delivery', 'Delivered'];

/** Milestones for the details screen: [{ key, label, done, at }]. */
export const buildOrderTimeline = order => {
  const o = order || {};
  const status = statusLabel(o);
  const times = {
    Placed: o.order_date_time || o.order_date,
    Accepted: o.accept_order_date_time || o.delivery_accepted_date_time,
    'Out for delivery': pickupTime(o),
    Delivered: o.order_deliverd_date_time,
  };

  if (status === 'Cancelled' || status === 'Rejected') {
    // Show what happened before the order stopped, then the terminal step.
    const steps = FLOW.filter(label => label === 'Placed' || has(times[label])).map(label => ({
      key: label,
      label,
      done: true,
      at: has(times[label]) ? String(times[label]) : '',
    }));
    steps.push({
      key: status,
      label: status === 'Cancelled' ? 'Cancelled' : 'Rejected by store',
      done: true,
      at: status === 'Rejected' && has(rejectTime(o)) ? String(rejectTime(o)) : '',
    });
    return steps;
  }

  const reached = FLOW.indexOf(status);
  return FLOW.map((label, i) => ({
    key: label,
    label,
    done: i <= reached,
    at: i <= reached && has(times[label]) ? String(times[label]) : '',
  }));
};

/** The assigned delivery partner, or null while none is assigned. */
export const deliveryPartner = order => {
  const o = order || {};
  const id = o.delivery_boy_id ?? o.delivery_partner_id;
  if (!has(id) || String(id) === '0') return null;
  return {
    id,
    name: o.delivery_boy_name || o.delivery_partner_name || '',
    phone:
      o.delivery_boy_mobile_number ||
      o.delivery_boy_mobile ||
      o.delivery_boy_phone ||
      o.delivery_partner_mobile ||
      '',
  };
};

/** Name, phone and address frozen onto the order when it was placed. */
export const shippingDetails = order => {
  const o = order || {};
  const details = {
    name: o.customer_name || '',
    phone: o.customer_mobile_number || '',
    address: o.delivery_address || '',
  };
  return details.name || details.phone || details.address ? details : null;
};
