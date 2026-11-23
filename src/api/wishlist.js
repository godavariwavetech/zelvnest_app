// Wishlist API for the Zel V Nest customer app (backend: public_app).
// Backed by wishlist_t. wishlist_type: '0' = shop, '1' = product/item.
import { BASE_URL, ENDPOINTS } from './config';

async function postJson(endpoint, payload) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

// POST /addwishlist
//   body: { location_id, wishlist_id, wishlist_type, table_name, customer_id, shop_id }
//   -> { status: 200, data: <OkPacket> }   (data.insertId is the new wishlist_t.id)
// Returns the new wishlist_t row id (needed later for deletewishlist), or null.
export async function addWishlist({
  location_id,
  wishlist_id,
  wishlist_type = '1',
  table_name,
  customer_id,
  shop_id = '0',
}) {
  const payload = {
    location_id: String(location_id ?? '0'),
    wishlist_id: String(wishlist_id),
    wishlist_type: String(wishlist_type),
    table_name: table_name || '',
    customer_id: String(customer_id),
    shop_id: String(shop_id ?? '0'),
  };
  console.log('[WISHLIST] addWishlist -> request', payload);
  const data = await postJson(ENDPOINTS.addWishlist, payload);
  console.log('[WISHLIST] addWishlist -> response', data);
  return data?.data?.insertId ?? null;
}

// POST /deletewishlist
//   body: { id }  (the wishlist_t.id returned when it was added)
export async function deleteWishlist(id) {
  const payload = { id };
  console.log('[WISHLIST] deleteWishlist -> request', payload);
  const data = await postJson(ENDPOINTS.deleteWishlist, payload);
  console.log('[WISHLIST] deleteWishlist -> response', data);
  return data;
}

// POST /getuserwishlist
//   body: { customer_id, shop_id } -> rows for that one shop
export async function getUserWishlist(customerId, shopId) {
  const payload = { customer_id: String(customerId), shop_id: String(shopId) };
  const data = await postJson(ENDPOINTS.getUserWishlist, payload);
  return Array.isArray(data?.data) ? data.data : [];
}
