import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cartKeyOf } from '../utils/groceryCart';
import { conflictsWithCart } from '../utils/cartKind';
import { isVariantAvailable, isItemAvailable } from '../utils/availability';

const CartContext = createContext(null);

const STORAGE_PREFIX = '@zelvnest/cart:';
const storageKeyFor = (customerId, cartType) =>
  `${STORAGE_PREFIX}${customerId || 'guest'}_${cartType}`;

/**
 * CartProvider - Persists both grocery and food carts using AsyncStorage.
 * Loads on mount, saves on any change, and clears when a new customer logs in.
 */
// Water Instant lines are tagged `category: 'Water'` by WaterTins, the only screen
// that adds them. Every other Daily Needs mapper sets `category` from
// getCategoryName(), which resolves sub_category_id to 'Grocery' / 'Meat' /
// 'Vegetables' / '' and never to 'Water', and the cart's own "Add More" cards set no
// category at all - so anything without the tag is a normal product. Water
// SUBSCRIPTION never reaches this cart (it posts straight to
// /subscription_order_placed), so it is not affected by this rule.
// Exported so any screen can classify a line with exactly the same test the cart uses.
export const isWaterInstant = item => (item?.category || '') === 'Water';

export const CartProvider = ({ customer, children }) => {
  const customerId = customer?.customer_id;

  // Grocery cart: { [itemId]: { item, qty } }
  const [groceryCart, setGroceryCart] = useState({});
  const groceryHydratedFor = useRef(null);
  // `add` must answer its caller synchronously (guardedAdd and the water flow both
  // branch on the return value), but groceryOps is memoised with no deps and so
  // cannot close over `groceryCart`. This ref mirrors the state for read-only
  // checks; `clear` updates it immediately as well (see below).
  const groceryCartRef = useRef({});

  // Food cart: { entries, restaurant }
  // entries: [{ item, quantity, cartKey, quantity_count }]
  // restaurant: { shop_id, shop_name, ... }
  const [foodCart, setFoodCart] = useState({ entries: [], restaurant: null });
  const foodHydratedFor = useRef(null);

  // Load grocery cart on mount or when customer changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKeyFor(customerId, 'grocery'));
        const parsed = raw ? JSON.parse(raw) : {};
        if (!cancelled) {
          setGroceryCart(parsed && typeof parsed === 'object' ? parsed : {});
          groceryHydratedFor.current = customerId || 'guest';
        }
      } catch (e) {
        console.log('[CART] grocery load error:', e?.message);
        if (!cancelled) groceryHydratedFor.current = customerId || 'guest';
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Load food cart on mount or when customer changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKeyFor(customerId, 'food'));
        const parsed = raw ? JSON.parse(raw) : { entries: [], restaurant: null };
        if (!cancelled) {
          setFoodCart(
            parsed && typeof parsed === 'object'
              ? { entries: parsed.entries || [], restaurant: parsed.restaurant || null }
              : { entries: [], restaurant: null }
          );
          foodHydratedFor.current = customerId || 'guest';
        }
      } catch (e) {
        console.log('[CART] food load error:', e?.message);
        if (!cancelled) foodHydratedFor.current = customerId || 'guest';
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Keep the synchronous mirror in step with the cart (hydration included).
  useEffect(() => {
    groceryCartRef.current = groceryCart;
  }, [groceryCart]);

  // Persist grocery cart (only after hydration to avoid overwriting stored data)
  useEffect(() => {
    if (groceryHydratedFor.current !== (customerId || 'guest')) return;
    AsyncStorage.setItem(storageKeyFor(customerId, 'grocery'), JSON.stringify(groceryCart)).catch(
      e => console.log('[CART] grocery save error:', e?.message)
    );
  }, [groceryCart, customerId]);

  // Persist food cart (only after hydration to avoid overwriting stored data)
  useEffect(() => {
    if (foodHydratedFor.current !== (customerId || 'guest')) return;
    AsyncStorage.setItem(storageKeyFor(customerId, 'food'), JSON.stringify(foodCart)).catch(e =>
      console.log('[CART] food save error:', e?.message)
    );
  }, [foodCart, customerId]);

  // Grocery cart operations
  const groceryOps = useMemo(
    () => ({
      // add(item, variant) — the single place a grocery cart key is produced.
      // Keys come from the shared cartKeyOf() helper so the "added" state stays
      // consistent with every screen that reads the cart. When a `variant`
      // (a product's quantity/size) is supplied, its presentation (name suffix,
      // price, size) is merged into the stored item while the product's backend
      // identifiers (item_id, shop_id, category_id, ...) are preserved for the
      // order payload. Variant lines are kept separate so sizes don't collapse.
      // Returns false without changing anything when the product (or the chosen
      // variant) is inactive in its shop. The screens already disable their ADD
      // buttons, but this is the choke point all of them go through, so an
      // unavailable item cannot reach the cart by any route — including the
      // cart's own "Add More" rail and the variant pickers.
      add: (item, variant) => {
        if (variant ? !isVariantAvailable(variant) : !isItemAvailable(item)) {
          console.log(
            '[CART] blocked add of unavailable item:',
            item?.item_name || item?.name,
          );
          return false;
        }
        // Water Instant and normal Daily Needs products must never share the cart.
        // Enforced here because this is the one writer every screen goes through:
        // DailyNeedsCart's "Add More" rail reaches it unwrapped from HomeScreen and
        // FoodShopItems, bypassing GroceryHomeScreen's guardedAdd prompt entirely.
        // Shop id is deliberately NOT considered - normal products from any number of
        // shops stay allowed, and two Water Instant lines stay allowed.
        // Returns false and changes nothing; clearing is the caller's decision, so the
        // existing clear-cart confirmation keeps control of the user experience.
        const current = Object.values(groceryCartRef.current || {});
        // Food & Treats is exclusive in the same way (see utils/cartKind).
        if (current.length && conflictsWithCart(current, item)) {
          console.log(
            '[CART] blocked mixing water / food / daily needs in one cart:',
            item?.item_name || item?.name,
          );
          return false;
        }
        const cartKey = cartKeyOf(item, variant);
        const storedItem = variant
          ? {
              ...item, // carry backend identifiers (item_id, shop_id, ...) + item_name
              id: cartKey,
              name: `${item.name || item.item_name || ''} (${variant.measurement_type || ''})`.trim(),
              price: Number(variant.selling_price) || 0,
              mrp: variant.actual_price != null ? Number(variant.actual_price) : (item.mrp ?? null),
              off: Number(variant.discount_percentage) || 0,
              quantity: variant.measurement_type || '',
              quantities: item.quantities || [],
            }
          : item;
        setGroceryCart(prev => {
          const existing = prev[cartKey];
          return {
            ...prev,
            [cartKey]: {
              item: storedItem,
              ...(variant ? { quantity: variant } : {}),
              qty: (existing ? existing.qty : 0) + 1,
              cartKey,
            },
          };
        });
        return true;
      },
      // Same availability rule as add(): a line whose size (or product) is not
      // orderable cannot grow, whichever button calls this.
      increment: id =>
        setGroceryCart(prev => {
          const existing = prev[id];
          if (!existing) return prev;
          const v = existing.quantity;
          if (v ? !isVariantAvailable(v) : !isItemAvailable(existing.item)) {
            console.log('[CART] blocked increment of unavailable item:', existing.item?.name || existing.item?.item_name);
            return prev;
          }
          return { ...prev, [id]: { ...existing, qty: existing.qty + 1 } };
        }),
      decrement: id =>
        setGroceryCart(prev => {
          const existing = prev[id];
          if (!existing) return prev;
          if (existing.qty <= 1) {
            const { [id]: _removed, ...rest } = prev;
            return rest;
          }
          return { ...prev, [id]: { ...existing, qty: existing.qty - 1 } };
        }),
      remove: id =>
        setGroceryCart(prev => {
          const { [id]: _removed, ...rest } = prev;
          return rest;
        }),
      // The mirror is reset synchronously, not just through the effect: guardedAdd
      // calls onClear() and then onAdd() within one tick, so without this the add
      // that the customer just confirmed would still see the old cart and be
      // rejected by the check above.
      clear: () => {
        groceryCartRef.current = {};
        setGroceryCart({});
      },
    }),
    []
  );

  // Food cart operations
  const foodOps = useMemo(
    () => ({
      add: (item, quantity, shop) => {
        setFoodCart(prev => {
          // Check if trying to mix restaurants
          if (prev.restaurant && prev.entries.length && String(prev.restaurant.shop_id) !== String(shop?.shop_id)) {
            return prev; // Return unchanged; caller should check return value and prompt
          }

          const cartKey = `${item.item_id || item.id || item.item_name}-${quantity.id}`;
          const idx = prev.entries.findIndex(e => e.cartKey === cartKey);

          if (idx >= 0) {
            const next = [...prev.entries];
            next[idx] = { ...next[idx], quantity_count: (next[idx].quantity_count || 1) + 1 };
            return { ...prev, entries: next, restaurant: shop };
          }

          return {
            entries: [...prev.entries, { item, quantity, cartKey, quantity_count: 1 }],
            restaurant: shop,
          };
        });
        return true;
      },
      clearAndAdd: (item, quantity, shop) => {
        const cartKey = `${item.item_id || item.id || item.item_name}-${quantity.id}`;
        setFoodCart({
          entries: [{ item, quantity, cartKey, quantity_count: 1 }],
          restaurant: shop,
        });
      },
      increment: cartKey =>
        setFoodCart(prev => ({
          ...prev,
          entries: prev.entries.map(e =>
            e.cartKey === cartKey ? { ...e, quantity_count: (e.quantity_count || 1) + 1 } : e
          ),
        })),
      decrement: cartKey =>
        setFoodCart(prev => {
          const filtered = prev.entries
            .map(e =>
              e.cartKey === cartKey
                ? { ...e, quantity_count: Math.max(0, (e.quantity_count || 1) - 1) }
                : e
            )
            .filter(e => e.quantity_count > 0);

          // Clear restaurant when cart empties
          return {
            entries: filtered,
            restaurant: filtered.length === 0 ? null : prev.restaurant,
          };
        }),
      clear: () => setFoodCart({ entries: [], restaurant: null }),
    }),
    []
  );

  // Helper: check if trying to add from different restaurant
  const canAddToFoodCart = useCallback(
    shopId => !foodCart.restaurant || !foodCart.entries.length || String(foodCart.restaurant.shop_id) === String(shopId),
    [foodCart.restaurant, foodCart.entries.length]
  );

  // Compute counts and totals
  const groceryCount = useMemo(
    () => Object.values(groceryCart).reduce((s, e) => s + e.qty, 0),
    [groceryCart]
  );
  const groceryTotal = useMemo(
    () =>
      Object.values(groceryCart).reduce(
        (s, e) => s + (Number(e.item.price) || 0) * e.qty,
        0
      ),
    [groceryCart]
  );
  const groceryEntries = useMemo(() => Object.entries(groceryCart).map(([key, value]) => ({
    ...value,
    cartKey: key, // Include the actual storage key so we can use it for remove/decrement operations
  })), [groceryCart]);

  const foodCount = useMemo(
    () => foodCart.entries.reduce((s, e) => s + (e.quantity_count || 1), 0),
    [foodCart.entries]
  );
  const foodTotal = useMemo(
    () =>
      foodCart.entries.reduce(
        (s, e) => s + (Number(e.quantity?.selling_price) || 0) * (e.quantity_count || 1),
        0
      ),
    [foodCart.entries]
  );

  const value = useMemo(
    () => ({
      // Grocery cart
      groceryCart,
      groceryCount,
      groceryTotal,
      groceryEntries,
      groceryOps,

      // Food cart
      foodCart,
      foodEntries: foodCart.entries,
      foodRestaurant: foodCart.restaurant,
      foodCount,
      foodTotal,
      foodOps,
      canAddToFoodCart,

      // Utils
      customerId,
    }),
    [
      groceryCart,
      groceryCount,
      groceryTotal,
      groceryEntries,
      groceryOps,
      foodCart,
      foodCount,
      foodTotal,
      foodOps,
      canAddToFoodCart,
      customerId,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
};

// Convenience hooks for individual cart types
export const useGroceryCart = () => {
  const { groceryCart, groceryCount, groceryTotal, groceryEntries, groceryOps } = useCart();
  return { cart: groceryCart, count: groceryCount, total: groceryTotal, entries: groceryEntries, ...groceryOps };
};

export const useFoodCart = () => {
  const { foodCart, foodCount, foodTotal, foodOps, canAddToFoodCart } = useCart();
  return {
    entries: foodCart.entries,
    restaurant: foodCart.restaurant,
    count: foodCount,
    total: foodTotal,
    canAddToRestaurant: canAddToFoodCart,
    ...foodOps,
  };
};

export default CartContext;
