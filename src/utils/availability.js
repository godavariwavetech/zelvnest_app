// Product and shop availability — the single rule set every screen and the cart use.
//
// The backend is the source of truth. It evaluates every condition on IST and the
// app never recalculates opening hours or time windows from the phone clock (see
// zel_v_nest_backend/utils/availability.js). Each variant (size) returned by
// /getitemslist and /getgroucery_category_items_list carries:
//
//   active_status        product only: switched ON and inside its time window
//   shop_active_status   its shop: switched ON, inside opening hours, no holiday
//   availability_status  FINAL: '0' = Active (can be ordered now),
//                        '1' = Currently Unavailable
//   unavailable_reason   why, when '1': shop_not_found | shop_inactive |
//                        shop_holiday | shop_closed | product_inactive | outside_slot
//   product_active_status, product_availability_status, shop_availability_status
//                        the same answer split by condition (informational;
//                        product_availability_status = active_status,
//                        shop_availability_status = shop_active_status)
//
// A product with no time slot configured follows its shop's hours; the backend
// already applies that, so nothing changes here.
//
// All flags use '0' = yes, '1' = no. Missing data is never read as available: a
// variant without availability_status counts as Active only when BOTH
// active_status and shop_active_status are present and '0' (older backend), and
// a shop row without shop_active_status counts as closed.

export const UNAVAILABLE_LABEL = 'Currently Unavailable';

const flagOf = v => (v === null || v === undefined ? null : String(v).trim());

/** Shop row (or anything carrying shop_active_status) the backend marked open. */
export const isShopOpen = row => flagOf(row?.shop_active_status) === '0';

/** Shop row that is not confirmed open: closed, or its status is missing. */
export const isShopClosed = row => !isShopOpen(row);

/**
 * Whether this variant (size) can be ordered right now. Uses the backend's
 * final availability_status; falls back to requiring both the product and its
 * shop to be '0' when that field is absent.
 */
export const isVariantAvailable = variant => {
  if (!variant) return false;
  const final = flagOf(variant.availability_status);
  if (final !== null) return final === '0';
  return flagOf(variant.active_status) === '0' && flagOf(variant.shop_active_status) === '0';
};

/**
 * Why a variant cannot be ordered (null when it can). The backend reason when it
 * sent one, otherwise derived from the flags; 'missing_status' when the data
 * needed to decide is absent.
 */
export const unavailableReasonOf = variant => {
  if (isVariantAvailable(variant)) return null;
  if (variant?.unavailable_reason) return variant.unavailable_reason;
  const shop = flagOf(variant?.shop_active_status);
  const product = flagOf(variant?.active_status);
  if (shop === '1') return 'shop_closed';
  if (product === '1') return 'product_unavailable';
  return 'missing_status';
};

/** True when the reason is about the shop rather than the product itself. */
export const isShopReason = reason => typeof reason === 'string' && reason.startsWith('shop_');

/** True when no variant of the product can be ordered (or it has no availability data). */
export const isItemUnavailable = item => {
  if (!item) return true;
  const qs = item.quantities;
  if (Array.isArray(qs) && qs.length > 0) return !qs.some(isVariantAvailable);
  return !isVariantAvailable(item);
};

export const isItemAvailable = item => !isItemUnavailable(item);

/** First orderable variant of a product, or null. */
export const firstAvailableVariant = item =>
  (Array.isArray(item?.quantities) ? item.quantities.find(isVariantAvailable) : null) || null;

/**
 * { [shopId]: { is_active, shop_name } } from /getshoplist rows, keyed by the
 * string shop id (both `id` and `shop_id` when a row carries them) so screens can
 * look up `map[String(item.shop_id)]`. is_active is the backend's open flag.
 */
export const buildShopStatusMap = (shops = []) => {
  const map = {};
  shops.forEach(shop => {
    if (!shop) return;
    const entry = { is_active: isShopOpen(shop), shop_name: shop.shop_name || shop.name || '' };
    [shop.shop_id, shop.id].forEach(id => {
      if (id != null && id !== '') map[String(id)] = entry;
    });
  });
  return map;
};
