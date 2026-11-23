// Single source of truth for grocery cart identity + lookups.
//
// The grocery cart is a shared Context object keyed by a string. Every screen
// (GroceryHomeScreen, DailyNeedsCategories, GroceryItems, ProductDetails and the
// DailyNeedsCart "Add More" rail) must resolve "is this product in the cart / how
// many" through THESE helpers. Routing every screen through the same functions is
// what keeps the "added" state consistent across sections — adding a product from
// one screen shows it as added everywhere it appears.
//
// Keys:
//   single item   -> `${baseId}`
//   variant line  -> `${baseId}::${variant.id}`   (always "::", never "-")

// Canonical product identity. The priority order is FIXED so the same product
// resolves to the same base id regardless of which screen's data shape produced
// it. API items carry item_id; hardcoded/fallback items fall back to the name.
export const baseIdOf = item =>
  String(item?.item_id ?? item?.name ?? item?.item_name ?? item?.id ?? '');

// Canonical storage key for a product (optionally a specific variant/quantity).
export const cartKeyOf = (item, variant) => {
  const base = baseIdOf(item);
  return variant && variant.id != null ? `${base}::${variant.id}` : base;
};

// Accept either the keyed cart object `{ [key]: entry }` or an already-built
// entries array `[{ item, qty, cartKey }]` and normalize to entries with cartKey.
const toEntries = cart =>
  Array.isArray(cart)
    ? cart
    : Object.entries(cart || {}).map(([cartKey, v]) => ({ ...v, cartKey }));

// The base id a stored entry belongs to, derived from its storage key. A variant
// line's key is `${base}::${variantId}`, so the part before "::" is its base id.
const entryBaseOf = e => String(e?.cartKey ?? '').split('::')[0];

// Total units of a product currently in the cart, summed across all its variants.
// (A single item is just its own line.)
export const qtyOf = (cart, item) => {
  const base = baseIdOf(item);
  if (!base) return 0;
  return toEntries(cart)
    .filter(e => entryBaseOf(e) === base)
    .reduce((s, e) => s + (e.qty || 0), 0);
};

// The storage key of a product line already in the cart, so callers can target
// decrement/remove. With a `variant` it resolves that exact variant line; without
// one it returns the first line belonging to the product (its first variant for
// multi-variant items). Returns null when the product isn't in the cart.
export const findCartKey = (cart, item, variant) => {
  const entries = toEntries(cart);
  if (variant && variant.id != null) {
    const key = cartKeyOf(item, variant);
    return entries.some(e => e.cartKey === key) ? key : null;
  }
  const base = baseIdOf(item);
  const hit = entries.find(e => entryBaseOf(e) === base);
  return hit ? hit.cartKey : null;
};
