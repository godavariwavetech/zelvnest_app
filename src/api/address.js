// Customer delivery-address API for the Zel V Nest customer app (backend: public_app).
// Backed by customer_delivery_address_t.
import { BASE_URL, ENDPOINTS } from './config';

// POST /get_customer_delivery_address
//   body: { customer_id }
//   -> { status: 200, data: [ { id, customer_id, address_type, full_address,
//        customer_name, customer_mobile_number, customer_latitude,
//        customer_longitude, location_id } ] }
export async function getAddresses(customerId) {
  const payload = { customer_id: customerId };
  console.log('[ADDRESS] getAddresses -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getCustomerAddresses}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ADDRESS] getAddresses -> response', data);
  return Array.isArray(data?.data) ? data.data : [];
}

// POST /post_customer_delivery_address
//   Inserts a new address every time (a customer can have several, even of the
//   same address_type). Pass `id` to update that existing address instead.
//   body: {
//     id,                      // optional: update this address instead of adding
//     customer_id, customer_name, customer_mobile_number,
//     address_type,            // 'Home' | 'Work' | 'Other'
//     full_address,
//     customer_latitude, customer_longitude,   // customer_longitude is NOT NULL
//     location_id
//   }
//   -> { status: 200, data: <OkPacket> }
export async function saveAddress(payload) {
  console.log('[ADDRESS] saveAddress -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.postCustomerAddress}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ADDRESS] saveAddress -> response', data);
  if (data?.status !== 200) {
    throw new Error(data?.message || 'Could not save address');
  }
  return data;
}

// POST /delete_customer_address
//   body: { id, customer_id }
export async function deleteAddress(id, customerId) {
  const payload = { id, customer_id: customerId };
  console.log('[ADDRESS] deleteAddress -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.deleteCustomerAddress}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[ADDRESS] deleteAddress -> response', data);
  return data;
}
