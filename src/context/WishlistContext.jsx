import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import HeartButton from '../components/HeartButton';
import { addWishlist, deleteWishlist } from '../api/wishlist';
import { DEFAULT_LOCATION_ID } from '../api/config';

// Global wishlist store.
//
// The backend (wishlist_t via /addwishlist, /deletewishlist) is the system of
// record, but its read endpoint (getuserwishlistfulldata) only joins shops and
// food-restaurant items, so it can't rebuild the full card for every daily-needs
// item. To keep the Wishlist screen reliable we also persist the display data of
// each wishlisted item locally (AsyncStorage), and mirror add/remove to the
// backend best-effort. No DB / backend changes are required.
//
// An entry is keyed by a stable composite of (table_name, shop_id, wishlist_id)
// and carries both the backend fields and the fields needed to render a card.

const WishlistContext = createContext(null);

// Stable key for an item across screens.
export const wishlistKey = ({ table_name, shop_id, wishlist_id }) =>
  `${table_name || 'x'}:${shop_id ?? '0'}:${wishlist_id}`;

// Normalise any item-card object (shapes vary per screen) + optional shop source
// ({ table_name, shop_id }) into a wishlist entry with both backend + display fields.
export const toWishlistEntry = (item = {}, source = {}) => {
  // Grouped items (e.g. water tins) carry price/size inside quantities[0].
  const q = Array.isArray(item.quantities) && item.quantities.length ? item.quantities[0] : {};
  
  // Use the same unified identifier as cart to ensure same item from different
  // sections (Fast Selling, Top Rated, API, etc.) gets the same wishlist entry
  // Priority: item_id (backend numeric ID) > name (for hardcoded items) > id (legacy)
  const unifiedId = item.item_id || item.name || item.id || item.item_name;
  
  return {
    wishlist_id: unifiedId,
    table_name: source.table_name || item.table_name || item.shop_items_tb_nm || '',
    shop_id: source.shop_id ?? item.shop_id ?? '0',
    wishlist_type: '1', // product/item
    // The shop that sells it. `shop_id` above is part of the entry's key and is '0'
    // for several listings, so it cannot be used to load the product again.
    product_shop_id: item.shop_id ?? null,
    // Display fields for the Wishlist screen cards.
    name: item.name || item.item_name || '',
    image: item.image || (item.item_image ? { uri: item.item_image } : null),
    price: item.price ?? Number(q.selling_price) ?? 0,
    mrp: item.mrp ?? (q.actual_price != null ? Number(q.actual_price) : null),
    off: item.off ?? 0,
    size: item.size || item.measurement || q.measurement_type || '',
    rating: item.rating ?? null,
  };
};

const STORAGE_PREFIX = '@zelvnest/wishlist:';
const storageKeyFor = customerId => `${STORAGE_PREFIX}${customerId || 'guest'}`;

export const WishlistProvider = ({ customer, location, children }) => {
  const customerId = customer?.customer_id;
  const locationId = location?.id || location?.location_id || DEFAULT_LOCATION_ID;

  // key -> entry ({ ...meta, ...display, backendId })
  const [entries, setEntries] = useState({});
  const hydratedFor = useRef(null);

  // Load this customer's persisted wishlist whenever the signed-in customer changes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKeyFor(customerId));
        const parsed = raw ? JSON.parse(raw) : {};
        if (!cancelled) {
          setEntries(parsed && typeof parsed === 'object' ? parsed : {});
          hydratedFor.current = customerId || 'guest';
        }
      } catch (e) {
        console.log('[WISHLIST] load error:', e?.message);
        if (!cancelled) hydratedFor.current = customerId || 'guest';
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Persist on change (only after the current customer's store has hydrated, so
  // we don't overwrite stored data with the empty initial state).
  useEffect(() => {
    if (hydratedFor.current !== (customerId || 'guest')) return;
    AsyncStorage.setItem(storageKeyFor(customerId), JSON.stringify(entries)).catch(e =>
      console.log('[WISHLIST] save error:', e?.message),
    );
  }, [entries, customerId]);

  const isWishlisted = useCallback(key => !!entries[key], [entries]);

  // Add or remove an item. `entry` carries the backend fields + display fields:
  //   { wishlist_id, table_name, shop_id, wishlist_type, name, image, price, mrp, off, size, rating }
  const toggle = useCallback(
    async entry => {
      const key = wishlistKey(entry);
      const existing = entries[key];

      if (existing) {
        // Optimistically remove locally, then mirror to the backend.
        setEntries(prev => {
          const { [key]: _removed, ...rest } = prev;
          return rest;
        });
        if (existing.backendId != null) {
          try {
            await deleteWishlist(existing.backendId);
          } catch (e) {
            console.log('[WISHLIST] delete error:', e?.message);
          }
        }
        return false;
      }

      // Optimistically add locally so the heart fills instantly.
      const localEntry = { ...entry, key, backendId: null };
      setEntries(prev => ({ ...prev, [key]: localEntry }));
      try {
        const backendId = await addWishlist({
          location_id: locationId,
          wishlist_id: entry.wishlist_id,
          wishlist_type: entry.wishlist_type || '1',
          table_name: entry.table_name,
          customer_id: customerId,
          shop_id: entry.shop_id,
        });
        if (backendId != null) {
          setEntries(prev =>
            prev[key] ? { ...prev, [key]: { ...prev[key], backendId } } : prev,
          );
        }
      } catch (e) {
        console.log('[WISHLIST] add error:', e?.message);
      }
      return true;
    },
    [entries, customerId, locationId],
  );

  // Items as an array, newest first-ish (object order is insertion order).
  const items = useMemo(() => Object.values(entries), [entries]);

  const value = useMemo(
    () => ({ entries, items, isWishlisted, toggle, customerId, locationId }),
    [entries, items, isWishlisted, toggle, customerId, locationId],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  // Safe no-op fallback so a card used outside the provider never crashes.
  if (!ctx) {
    return {
      entries: {},
      items: [],
      isWishlisted: () => false,
      toggle: () => {},
      customerId: null,
      locationId: DEFAULT_LOCATION_ID,
    };
  }
  return ctx;
};

/**
 * Drop-in wishlist heart for item cards. Reads/writes the global wishlist.
 * Pass the item's `entry` (wishlist_id + display fields; table_name/shop_id when
 * available). Visual props mirror HeartButton (buttonStyle, iconStyle, hitSlop).
 */
export const WishlistHeart = ({ entry, buttonStyle, iconStyle, hitSlop }) => {
  const { isWishlisted, toggle } = useWishlist();
  const key = wishlistKey(entry || {});
  return (
    <HeartButton
      buttonStyle={buttonStyle}
      iconStyle={iconStyle}
      hitSlop={hitSlop}
      liked={isWishlisted(key)}
      onToggle={() => toggle(entry)}
    />
  );
};

export default WishlistContext;
