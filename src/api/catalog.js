// Catalog API calls for the Zel V Nest customer app (backend: public_app).
// Shops + items that sit under a (sub)category. Base URL/endpoints in ./config.js
import {
  BASE_URL,
  ENDPOINTS,
  resolveBannerImageUrl,
  USER_LAT,
  USER_LNG,
  DEFAULT_LOCATION_ID,
} from './config';

// POST /getgroucery_category_items_list
//   body: { sub_category_id }
//   -> { status: 200, data: [ { id, item_name, item_image, selling_price, actual_price, ... } ] }
// Used for Groceries / Vegetables (items shown directly, no shop step).
export async function getGroceryCategoryItems(subCategoryId) {
  const payload = { sub_category_id: subCategoryId };
  console.log('[CATALOG] getGroceryCategoryItems -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getGroceryCategoryItemsList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[CATALOG] getGroceryCategoryItems -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  // Item images may be external CDN URLs (e.g. images.unsplash.com) or a
  // server-local upload URL. Use the host-preserving resolver so external
  // hosts survive and only localhost/127.0.0.1 is swapped to API_ORIGIN.
  return list.map(it => ({ ...it, item_image: resolveBannerImageUrl(it.item_image) }));
}

// POST /getshoplist
//   body: { shop_id, category_id, location_id, shop_latitude, shop_longitude }
//   -> { status: 200, data: [ [ ...shops ], [ ...filters ] ] }
// NOTE: this endpoint runs TWO SELECTs (shops + filter list) with
// multipleStatements, so `data` is an array of two result sets:
// data[0] = shops, data[1] = filters. We only want the shops.
// Used for Meat / Water (shops shown first, then their items).
// Returns BOTH result sets the backend sends:
//   { shops:   [ { shop_id, shop_name, shop_image, shop_rating, distance, shop_items_tb_nm, ... } ],
//     filters: [ { id, filter_id, filter_name, shopIds: [ '76', ... ] } ] }
// Each filter row lists (via GROUP_CONCAT) the shop ids that offer that filter,
// so a screen can show only the filters relevant to a given shop.
export async function getShopListFull({ shopIds, categoryId, locationId = DEFAULT_LOCATION_ID }) {
  const payload = {
    shop_id: shopIds || 0,
    category_id: categoryId,
    location_id: locationId,
    shop_latitude: USER_LAT,
    shop_longitude: USER_LNG,
  };
  console.log('[CATALOG] getShopList -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getShopList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[CATALOG] getShopList -> response', data);

  // data = [ [...shops], [...filters] ] (two SELECTs via multipleStatements).
  const raw = data?.data;
  const shopsRaw = Array.isArray(raw) ? (Array.isArray(raw[0]) ? raw[0] : raw) : [];
  const filtersRaw = Array.isArray(raw) && Array.isArray(raw[1]) ? raw[1] : [];

  // Host-preserving resolver: keep external CDN hosts (e.g. images.unsplash.com)
  // and only swap a server-local host (localhost/127.0.0.1) to API_ORIGIN. Using
  // resolveImageUrl here would rewrite the host of *every* URL and break external
  // shop images.
  const shops = shopsRaw.map(s => ({ ...s, shop_image: resolveBannerImageUrl(s.shop_image) }));
  const filters = filtersRaw.map(f => ({
    id: f.id,
    filter_id: f.filter_id,
    filter_name: f.filter_name,
    // GROUP_CONCAT(shop_id) comes back as a comma-joined string.
    shopIds: String(f['GROUP_CONCAT(shop_id)'] || '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean),
  }));
  return { shops, filters };
}

// Backwards-compatible helper: just the shops array.
export async function getShopList(args) {
  const { shops } = await getShopListFull(args);
  return shops;
}

// POST /getitemslist
//   body: { shop_items_tb_nm, shop_id }
//   -> { status: 200, data: [ { id, item_name, item_image, selling_price, actual_price, ... } ] }
// Used to list a single shop's items (e.g. a meat shop / water plant).
export async function getItemsList(shopItemsTbNm, shopId) {
  const payload = { shop_items_tb_nm: shopItemsTbNm, shop_id: shopId };
  console.log('[CATALOG] getItemsList -> request', payload);
  const res = await fetch(`${BASE_URL}${ENDPOINTS.getItemsList}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  console.log('[CATALOG] getItemsList -> response', data);

  const list = Array.isArray(data?.data) ? data.data : [];
  // Host-preserving resolver: keep external CDN hosts, swap only localhost.
  return list.map(it => ({ ...it, item_image: resolveBannerImageUrl(it.item_image) }));
}
