// Auth API calls for the Zel V Nest customer app (backend: public_app).
// Base URL and endpoint paths live in ./config.js
import { BASE_URL, ENDPOINTS } from './config';

// POST /getuserloginotp -> { status: 200, loginotp } | { status: 400, message }
export async function sendLoginOtp(mobileNumber) {
  const payload = { customer_mobile_number: mobileNumber };
  console.log('[AUTH] sendLoginOtp -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getUserLoginOtp}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[AUTH] sendLoginOtp -> response', data);
  return data;
}

// POST /customerlogin -> { status: 200, data: { customer_id, customer_mobile_number, ... } }
export async function customerLogin(mobileNumber) {
  const payload = { customer_mobile_number: mobileNumber };
  console.log('[AUTH] customerLogin -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.customerLogin}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[AUTH] customerLogin -> response', data);
  return data;
}
