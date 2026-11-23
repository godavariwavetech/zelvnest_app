// Category API calls for the Zel V Nest customer app (backend: public_app).
// Base URL and endpoint paths live in ./config.js
import { BASE_URL, ENDPOINTS, resolveImageUrl, resolveBannerImageUrl } from './config';

// POST /getlocationctgrylist -> { status: 200, data: [ { id, category_name, category_image, ... } ] }
export async function getCategories() {
  console.log('[CATEGORIES] getCategories -> request');
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getLocationCategoryList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const data = await res.json();
  console.log('[CATEGORIES] getCategories -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  // Rewrite each image URL so it loads on a physical device (backend sends localhost URLs).
  return list.map(c => ({ ...c, category_image: resolveImageUrl(c.category_image) }));
}

// POST /getgrocerysubcategories
//   body: { category_id }   (location_id kept for signature compatibility; unused server-side)
//   Source: sub_category_tbl (admin-managed subcategory list), LEFT JOINed with
//   shop_subcategory_list_t to attach the shop ids each subcategory maps to.
//   -> { status: 200, data: [ { sub_category_id, category_id, category_name, sub_category_name, sub_category_image, shop_id } ] }
export async function getSubCategories(categoryId, locationId) {
  const payload = { category_id: categoryId, location_id: locationId };
  console.log('[CATEGORIES] getSubCategories -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getGrocerySubCategories}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[CATEGORIES] getSubCategories -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  // Rewrite each image URL so it loads on a physical device (backend sends localhost URLs).
  // Use the lenient banner resolver that preserves external CDN URLs.
  return list.map(c => ({ ...c, sub_category_image: resolveBannerImageUrl(c.sub_category_image) }));
}

// POST /getshopsubcategorylist
//   body: { category_id, location_id }
//   Source: shop_subcategory_list_t grouped by sub_category_id (the subcategories
//   that actually have shops at this location). Used for the Daily Needs browse
//   screen's left sidebar (banner -> GroceryProductsScreen).
//   -> { status: 200, data: [ { id, shop_id (GROUP_CONCAT), category_id, sub_category_id, sub_category_name, sub_category_image } ] }
export async function getShopSubCategories(categoryId, locationId) {
  const payload = { category_id: categoryId, location_id: locationId };
  console.log('[CATEGORIES] getShopSubCategories -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getShopSubCategoryList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[CATEGORIES] getShopSubCategories -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  return list.map(c => ({ ...c, sub_category_image: resolveBannerImageUrl(c.sub_category_image) }));
}
