import { getShopListFull, getItemsList } from '../api/catalog';
import { DEFAULT_LOCATION_ID } from '../api/config';

const FOOD_CATEGORY_ID = 1;
const DAILY_CATEGORY_ID = 2;
const DAILY_ITEMS_TABLE = 'z_daily_essentials_item_lst_t';
const MAX_SIBLINGS = 10;

// '0' / empty mean "no specific shop" in wishlist entries.
const realShopId = id => (id == null || id === '' || String(id) === '0' ? null : String(id));
const sameId = (a, b) => String(a ?? '') === String(b ?? '');

/**
 * Load the live product behind a saved wishlist entry.
 *
 * /getitemslist groups rows by item_name and returns no item id, so an entry's
 * wishlist_id is the product name, and only some listings saved the real shop. The
 * shop (and through it the items table) is therefore resolved first; entries saved
 * without one fall back to the first shop selling that product.
 *
 * @returns {Promise<null | { kind: 'food'|'water'|'product', item, shop, siblings }>}
 *   `item` is the raw /getitemslist group with its shop's name/image, `shop` the
 *   /getshoplist row (null when not listed). null = the product no longer exists.
 *   Rejects on network failure.
 */
export async function loadWishlistProduct(entry) {
  const isFood = /food/i.test(entry.table_name || '');
  const { shops } = await getShopListFull({
    shopIds: 0,
    categoryId: isFood ? FOOD_CATEGORY_ID : DAILY_CATEGORY_ID,
    locationId: DEFAULT_LOCATION_ID,
  });
  const shopRow = id => shops.find(s => sameId(s.shop_id, id)) || null;
  const findItem = list =>
    list.find(it => sameId(it.item_id ?? it.item_name, entry.wishlist_id)) ||
    list.find(it => it.item_name === entry.name);

  let shopId = realShopId(entry.product_shop_id) || realShopId(entry.shop_id);
  let shop = shopId ? shopRow(shopId) : null;
  // The saved table_name is not always a real table ('food_items'), so the shop's
  // own table wins.
  const table = shop?.shop_items_tb_nm || (isFood ? null : DAILY_ITEMS_TABLE);
  if (!table) return null;

  if (!shopId) {
    const anyShopItem = findItem(await getItemsList(table, 0));
    shopId = realShopId(anyShopItem?.shop_id);
    if (!shopId) return null;
    shop = shopRow(shopId);
  }

  const withShop = it => ({
    ...it,
    shop_id: it.shop_id ?? shopId,
    shop_name: shop?.shop_name || it.shop_name || '',
    shop_image: shop?.shop_image || it.shop_image || '',
  });
  const list = (await getItemsList(table, shopId)).map(withShop);
  const item = findItem(list);
  if (!item) return null;

  const isWater =
    /water/i.test(item.sub_category_name || '') ||
    (item.quantities || []).some(q => q.water_type);
  // The tins screen loads by shop, so it cannot open without the shop's row.
  if (isWater && !shop) return null;

  const siblings = list
    .filter(it => it !== item && sameId(it.sub_category_id, item.sub_category_id))
    .slice(0, MAX_SIBLINGS);

  return { kind: isFood ? 'food' : isWater ? 'water' : 'product', item, shop, siblings };
}
