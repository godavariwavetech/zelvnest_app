// Orders API for the Zel V Nest customer app (backend: public_app).
import { BASE_URL, ENDPOINTS, resolveBannerImageUrl } from './config';

// POST /getorderlist
//   body: { customer_id, order_id }   (order_id 0 = all of this customer's orders)
//   Source (public_mainModel.getorderlistMdl):
//     SELECT o.*, s.shop_name, s.shop_image, ... FROM order_lst_t o
//     JOIN shop_list_t s ON s.id = o.shop_id
//     WHERE o.customer_id = ? AND o.order_status != 7 ORDER BY o.id DESC
//   -> { status: 200, data: [ { order_id, id, order_date, item_count, grand_total,
//        order_status, payment_type, shop_name, shop_image, delivery_address, ... } ] }
export async function getOrderList(customerId, orderId = 0) {
  // The model narrows on `AND o.id = ?` for any non-zero order_id, and compares
  // with !== 0, so this must be a number or every call would be narrowed.
  const payload = { customer_id: customerId, order_id: Number(orderId) || 0 };
  console.log('[ORDERS] getOrderList -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getOrderList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] getOrderList -> response (full)', JSON.stringify(data, null, 2));
  return Array.isArray(data?.data) ? data.data : [];
}

/**
 * One order row, refetched live.
 *
 * Reuses /getorderlist rather than adding an endpoint: getorderlistMdl already
 * narrows to a single row when order_id is non-zero. The Order Details screen
 * calls this to pick up status changes, delivery partner assignment and the
 * milestone timestamps without reloading the customer's whole order list.
 *
 * Returns null when the order is not in the response, which includes the one
 * case the query deliberately hides (order_status 7, waiting for payment).
 */
export async function getOrderById(customerId, orderId) {
  if (!customerId || !orderId) return null;
  const rows = await getOrderList(customerId, orderId);
  const match = rows.find(r => Number(r.id) === Number(orderId));
  return match || null;
}

// POST /orderplaced
//   Coupons: send `coupons: [{ coupon_id, shop_id }]` - one entry per shop whose
//   coupon is applied. The backend re-validates each against that shop's own
//   subtotal, recomputes every discount, and stores the combined total in
//   coupon_amount plus the per-coupon split in coupon_breakdown. The flat
//   coupon_id / coupon_shop_id fields are still sent for a single-coupon order.
//   Creates an order. The backend auto-generates order_id, order_date(_time),
//   vendor_otp and customer_otp, so we only send the cart/customer fields.
//   body: {
//     customer_id, customer_name, customer_mobile_number,
//     category_id, admin_percentage, item_count,
//     total_amount, actual_total_amount, total_saving_amount, coupon_amount,
//     coupon_type, coupon_id, delivery_charges, grand_total,
//     location_id, location_name, payment_type, payment_id, order_status,
//     order_instructions, delivery_instructions, delivery_address,
//     order_latitude, order_longitude, slot_timings, order_distance,
//     ext_del_charge, shop_id, order_type,
//     delivery_charges_gst, handling_charges, packing_charges,
//     packing_charges_gst, donation_charges,
//     sub_order_array: [ { item_name, item_image, item_id, category_id,
//       sub_category_id, category_name, sub_category_name, actualitem_price,
//       item_price, sub_item_count, item_total_amount, filter_name,
//       item_description, saving_price, shop_id, filter_one, rack_code,
//       measurement_type } ]
//   }
//   client_request_id: repeated when the same cart is retried, so the backend can
//   return the first order instead of creating a second one.
//   -> { status: 200, id, order_id, order_date, order_date_time }
//   -> { status: 4xx|500, code, message }   (message is written for the customer)
// Throws an Error with `code`: the backend's code, 'NETWORK' when no answer came
// back (the order may or may not exist), or 'SERVER_ERROR'.
export async function placeOrder(payload) {
  console.log('[ORDERS] placeOrder -> request', payload);
  let res;
  try {
    res = await fetch(`${BASE_URL}${ENDPOINTS.orderPlaced}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    const err = new Error(e?.message || 'Network request failed');
    err.code = 'NETWORK';
    throw err;
  }
  // A crashed or proxied server answers with an HTML page, not JSON.
  const data = await res.json().catch(() => null);
  console.log('[ORDERS] placeOrder -> response', data || `HTTP ${res.status}, not JSON`);

  if (data?.status !== 200) {
    const err = new Error(data?.message || data?.msg || 'Order could not be placed');
    err.code = data?.code || (data?.status === 400 ? 'REJECTED' : 'SERVER_ERROR');
    // 409 = the server's availability check rejected one or more lines
    // (switched off, outside its time window, or its shop is closed).
    // data.unavailable_items: [{ item_name, reason: 'unavailable' | 'shop_closed' | 'not_found' | 'empty' }]
    if (data?.status === 409) {
      err.unavailable = true;
      err.code = 'ITEMS_UNAVAILABLE';
      err.items = Array.isArray(data.unavailable_items) ? data.unavailable_items : [];
    }
    throw err;
  }
  return data;
}

// POST /getorderdetails
//   body: { order_id }   (the NUMERIC order_lst_t.id, i.e. the `id` field on a
//   getOrderList row — NOT the long order_id string)
//   Source: SELECT * FROM sub_orders_items_t WHERE order_id = ?
//   -> { status: 200, data: [ { item_name, item_image, item_id, sub_item_count,
//        item_price, actualitem_price, item_total_amount, saving_price,
//        measurement_type, filter_name, sub_category_name, item_description } ] }
export async function getOrderDetails(orderId) {
  const payload = { order_id: orderId };
  console.log('[ORDERS] getOrderDetails -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getOrderDetails}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] getOrderDetails -> response (full)', JSON.stringify(data, null, 2));

  const list = Array.isArray(data?.data) ? data.data : [];
  // item_image may be an external CDN URL or a server-local upload URL.
  return list.map(it => ({ ...it, item_image: resolveBannerImageUrl(it.item_image) }));
}

// POST /cancleorder
//   body: { order_id, customer_id, order_cancel_msg }
//     order_id — the NUMERIC order_lst_t.id (the `id` field on a getOrderList
//                row), same as getOrderDetails.
//
//   Source (public_mainCtrl.cancleorderCtrl): it first runs checkorderstatusMdl
//   (`WHERE order_status = '0' AND id = ?`), so the cancel only goes through
//   while the order is still at "placed". Once the vendor accepts it (status 1)
//   the row stops matching and the backend answers status 300 instead — that is
//   the "vendor already accepted" case, not a failure.
//
//   -> { status: 200, data: <mysql update result> }   cancelled
//      { status: 300, data: [] }                      no longer cancellable
//
// Resolves to { cancelled: true } or { cancelled: false, reason: 'accepted' }
// so callers can tell the two apart without inspecting status codes.
export async function cancelOrder({ orderId, customerId, reason = '' }) {
  const payload = {
    order_id: orderId,
    customer_id: customerId,
    order_cancel_msg: reason,
  };
  console.log('[ORDERS] cancelOrder -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.cancelOrder}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] cancelOrder -> response', data);

  if (data?.status === 200) return { cancelled: true };
  // 300 = checkorderstatusMdl found no row at status 0 any more.
  if (data?.status === 300) return { cancelled: false, reason: 'accepted' };
  throw new Error(data?.message || 'Order could not be cancelled');
}

// POST /postorderrating
//   body: { order_id, shop_id, rating, comment }
//     order_id — the NUMERIC order_lst_t.id, as for getOrderDetails.
//
//   Source (public_mainCtrl.postorderrating): writes
//   order_lst_t.order_rating_status + rating_comment, then calls
//   updateshoprating, which folds the score into shop_list_t.shop_rating —
//   that second step is why shop_id has to be sent.
//
//   -> { status: 200, data: <mysql update result> }
//
// Note the controller only answers when the first update returns a result, so a
// non-200 is reported as a failure and the caller keeps the form open.
export async function submitOrderRating({ orderId, shopId, rating, comment = '' }) {
  const payload = {
    order_id: orderId,
    shop_id: shopId,
    rating: Number(rating),
    comment: String(comment || ''),
  };
  console.log('[ORDERS] submitOrderRating -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.postOrderRating}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] submitOrderRating -> response', data);
  if (data?.status !== 200) {
    throw new Error(data?.message || 'Rating could not be saved');
  }
  return true;
}

// POST /application_common_api
//   body: {}
//   Source (public_mainModel.application_common_apiMdl):
//     SELECT * FROM application_table WHERE d_in = 0 LIMIT 1
//   -> { status: 200, data: [ { handling_charges, extra_charge, delivery_fixed_charges,
//        donation_charges, gst_percentage, rain_surge_charge, ... } ] }
// The app-wide charge settings. delivery_fixed_charges and donation_charges come back
// as STRINGS from MySQL, so every field is coerced with Number() here - concatenating
// them into a total ("20" + 10) is the failure this guards against.
// Returns zeros when the row is missing so the cart still renders a complete bill.
export async function getApplicationCommon() {
  console.log('[ORDERS] getApplicationCommon -> request');
  const res = await fetch(`${BASE_URL}${ENDPOINTS.applicationCommon}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const data = await res.json();
  console.log('[ORDERS] getApplicationCommon -> response', data);

  const row = (Array.isArray(data?.data) ? data.data[0] : data?.data) || {};
  return {
    handlingCharges: Number(row.handling_charges) || 0,
    extraCharge: Number(row.extra_charge) || 0,
    deliveryFixedCharges: Number(row.delivery_fixed_charges) || 0,
    donationCharges: Number(row.donation_charges) || 0,
    gstPercentage: Number(row.gst_percentage) || 0, // read but not applied (GST is off)
  };
}
