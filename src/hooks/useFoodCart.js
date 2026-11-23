import { useCallback, useEffect, useState } from 'react';

// Shared "food" cart, lifted above the per-restaurant item screens (FoodShopItems)
// so it persists when you leave a restaurant and when you switch Home tabs.
//
// A food cart holds items from a single restaurant at a time; adding an item
// from a different restaurant is reported as a conflict (add() returns false) so
// the UI can prompt the user, then call clearAndAdd() to replace the cart.
//
// Entry shape: { item, quantity, cartKey, quantity_count }
//   item     -> the raw /getitemslist item row
//   quantity -> the chosen item.quantities[] option ({ id, selling_price, ... })
export function useFoodCart() {
  const [entries, setEntries] = useState([]);
  // The restaurant (shop row) the current cart belongs to; null when empty.
  const [restaurant, setRestaurant] = useState(null);

  // One cart line per (item, quantity) combination.
  const cartKeyOf = (item, quantity) =>
    `${item.item_id || item.id || item.item_name}-${quantity.id}`;

  // Drop the restaurant association once the cart empties out (e.g. the last
  // item was decremented away), so the next add can start a fresh cart.
  useEffect(() => {
    if (entries.length === 0 && restaurant) setRestaurant(null);
  }, [entries.length, restaurant]);

  // Add one unit of item+quantity. Returns false (without changing anything)
  // when it would mix in a second restaurant; the caller should prompt and then
  // call clearAndAdd() to replace the cart.
  const add = useCallback(
    (item, quantity, shop) => {
      const shopId = String(shop?.shop_id);
      if (restaurant && entries.length && String(restaurant.shop_id) !== shopId) {
        return false;
      }
      const cartKey = cartKeyOf(item, quantity);
      setEntries(prev => {
        const idx = prev.findIndex(e => e.cartKey === cartKey);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity_count: (next[idx].quantity_count || 1) + 1 };
          return next;
        }
        return [...prev, { item, quantity, cartKey, quantity_count: 1 }];
      });
      setRestaurant(shop);
      return true;
    },
    [restaurant, entries.length],
  );

  // Replace the whole cart with a single item from a new restaurant (used after
  // the user confirms the restaurant-conflict prompt).
  const clearAndAdd = useCallback((item, quantity, shop) => {
    setEntries([{ item, quantity, cartKey: cartKeyOf(item, quantity), quantity_count: 1 }]);
    setRestaurant(shop);
  }, []);

  const increment = useCallback(cartKey => {
    setEntries(prev =>
      prev.map(e =>
        e.cartKey === cartKey ? { ...e, quantity_count: (e.quantity_count || 1) + 1 } : e,
      ),
    );
  }, []);

  const decrement = useCallback(cartKey => {
    setEntries(prev =>
      prev
        .map(e =>
          e.cartKey === cartKey
            ? { ...e, quantity_count: Math.max(0, (e.quantity_count || 1) - 1) }
            : e,
        )
        .filter(e => e.quantity_count > 0),
    );
  }, []);

  const clear = useCallback(() => {
    setEntries([]);
    setRestaurant(null);
  }, []);

  const count = entries.reduce((s, e) => s + (e.quantity_count || 1), 0);
  const total = entries.reduce(
    (s, e) => s + (Number(e.quantity?.selling_price) || 0) * (e.quantity_count || 1),
    0,
  );

  return {
    entries,
    restaurant,
    count,
    total,
    add,
    clearAndAdd,
    increment,
    decrement,
    clear,
  };
}

export default useFoodCart;
