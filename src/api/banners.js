// Banner API calls for the Zel V Nest customer app (backend: public_app).
// Base URL and endpoint paths live in ./config.js
import {
  BASE_URL,
  ENDPOINTS,
  resolveBannerImageUrl,
} from './config';

// POST /getbannerslist
//   body: { location_id }
//   Source (public_mainModel.getbannerslistMdl):
//     SELECT id, banner_type, location_id, category_id, category_name,
//            banner_image, item_id, shop_id
//     FROM banners_lst_t
//     WHERE location_id IN (0, ?) AND d_in = 0 ORDER BY id DESC
//   -> { status: 200, data: [ { id, banner_type, location_id, category_id,
//                               category_name, banner_image, item_id, shop_id } ] }
//
// banner_image may point at this node server (http://localhost:2409/...) OR an
// external CDN (https://varadhifood.com/...). resolveBannerImageUrl rewrites only
// the server-local host so it loads on a physical device, and leaves CDN URLs as-is.
export async function getBanners(locationId) {
  const payload = { location_id: locationId };
  console.log('[BANNERS] getBanners -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getBannersList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[BANNERS] getBanners -> response', data);

  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.map(b => ({
    ...b,
    banner_image: resolveBannerImageUrl(b.banner_image),
  }));
}

// Pick the banners for one slot of the UI.
//   type       - required banner_type (see BANNER_TYPE in config.js)
//   categoryId - optional; keep only this category (plus category_id 0 = "both").
//                Omit to keep every category (e.g. the HomeScreen top banner).
export function filterBanners(banners = [], { type, categoryId } = {}) {
  return banners.filter(b => {
    if (Number(b.banner_type) !== Number(type)) return false;
    if (categoryId == null) return true;
    return Number(b.category_id) === Number(categoryId) || Number(b.category_id) === 0;
  });
}
