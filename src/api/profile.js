// Profile API calls for the Zel V Nest customer app (backend: public_app).
// Base URL and endpoint paths live in ./config.js
import { BASE_URL, ENDPOINTS } from './config';

// POST /getprofile -> { status: 200, data: [ { id, customer_name, customer_mobile_number,
//   customer_email, customer_dob, gender, anniversary, profile_image, ... } ] }
// Returns the single customer row (or null if not found).
export async function getProfile(customerId) {
  const payload = { customer_id: customerId };
  console.log('[PROFILE] getProfile -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getProfile}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[PROFILE] getProfile -> response', data);
  // The backend wraps the row set in `data`; the customer is the first row.
  return Array.isArray(data?.data) ? data.data[0] ?? null : null;
}

// POST /update_customer_profile -> { status: 200, data: <mysql update result> }
//
// The backend keeps the existing image when `iamgeeevnt === 0` (using
// `pervious_image`), otherwise it expects `image` as a base64 data URI. This app
// has no image picker yet, so we always keep the current image.
//
// @param {object} profile
// @param {number|string} profile.customerId
// @param {string} profile.name
// @param {string} profile.mobile
// @param {string} profile.email
// @param {string} profile.dob
// @param {string} profile.gender
// @param {string} [profile.anniversary]
// @param {string} [profile.previousImage]  Current profile_image URL to retain.
export async function updateCustomerProfile(profile) {
  const payload = {
    customer_id: profile.customerId,
    customer_name: profile.name,
    customer_mobile_number: profile.mobile,
    customer_email: profile.email,
    customer_dob: profile.dob,
    // Default to '' so the value is never `undefined` — the mysql driver rejects
    // undefined bind params, which would abort the whole UPDATE on the backend.
    gender: profile.gender ?? '',
    anniversary: profile.anniversary ?? '',
    // Keep the existing image (no picker wired up yet).
    iamgeeevnt: 0,
    pervious_image: profile.previousImage ?? '',
  };
  console.log('[PROFILE] updateCustomerProfile -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.updateCustomerProfile}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[PROFILE] updateCustomerProfile -> response', data);
  return data;
}

// POST /deleteaccount -> { status: 200, data: <mysql delete result> }
// Permanently removes the customer row. `userId` is the customer id.
export async function deleteAccount(userId) {
  const payload = { user_id: userId };
  console.log('[PROFILE] deleteAccount -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.deleteAccount}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[PROFILE] deleteAccount -> response', data);
  return data;
}
