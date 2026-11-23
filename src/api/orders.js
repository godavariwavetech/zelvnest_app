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
export async function getOrderList(customerId) {
  const payload = { customer_id: customerId, order_id: 0 };
  console.log('[ORDERS] getOrderList -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getOrderList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] getOrderList -> response', data);

  return Array.isArray(data?.data) ? data.data : [];
}

// POST /orderplaced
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
//   -> { status: 200, id, order_id, order_date, order_date_time }
export async function placeOrder(payload) {
  console.log('[ORDERS] placeOrder -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.orderPlaced}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ORDERS] placeOrder -> response', data);

  if (data?.status !== 200) {
    throw new Error(data?.message || 'Order could not be placed');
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
  console.log('[ORDERS] getOrderDetails -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  // item_image may be an external CDN URL or a server-local upload URL.
  return list.map(it => ({ ...it, item_image: resolveBannerImageUrl(it.item_image) }));
}
