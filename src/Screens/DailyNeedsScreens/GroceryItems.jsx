import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Modal,
  StatusBar,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import CartBar from '../../components/CartBar';
import DailyNeedsCart from './DailyNeedsCart';
import ProductDetails from './ProductDetails';
import { getGroceryCategoryItems, getShopListFull, getItemsList } from '../../api/catalog';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { getCategoryName } from '../../context/CategoryContext';
import { qtyOf, findCartKey } from '../../utils/groceryCart';

const itemPlaceholder = require('../../assets/categoryImages/groceries.png');
// Shared fallback icon for the left sidebar filter entries (no per-filter image).
const sideFallback = require('../../assets/categoryImages/groceries.png');

// Marker id for the "All" sidebar entry (show every item, no shop filter).
const ALL_ID = 'ALL';

// Sort options for the Filter button. 'relevance' keeps the backend order.
const SORT_OPTIONS = [
  { key: 'relevance', label: 'Relevance' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'rating', label: 'Rating: High to Low' },
  { key: 'discount', label: 'Discount: High to Low' },
];

const SORTERS = {
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
  discount: (a, b) => b.off - a.off,
};

// Map a backend daily-essentials item (grouped by item_name, each carrying a
// `quantities` array of its sizes) to the card shape ProductCard / ProductDetails
// expect. Pricing comes from the first/cheapest variant; the full `quantities`
// list is kept so the details screen can show a size picker. rating/price/mrp
// must be numbers (UI calls .toFixed / .toLocaleString), so coerce defensively.
const toProductCard = it => {
  const q = (it.quantities && it.quantities[0]) || {};
  const price = Number(q.selling_price) || 0;
  const mrp = Number(q.actual_price) || price;
  const off =
    Number(q.discount_percentage) ||
    (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
  const filter = String(it.filter_one || '').toLowerCase();
  
  return {
    id: it.shop_id != null ? `${it.shop_id}-${it.item_name}` : it.item_name,
    shopId: it.shop_id,
    name: it.item_name || '',
    sub: q.measurement_type || it.item_description || '',
    description: it.item_description || '',
    image: it.item_image ? { uri: it.item_image } : itemPlaceholder,
    rating: Number(it.rating) || 4,
    price,
    mrp,
    off,
    veg: filter ? !filter.includes('non') : true,
    quantities: it.quantities || [],
    // Include category fields for cart grouping (look up canonical category by sub_category_id)
    category: getCategoryName(it),
    item_id: it.item_id,
    item_image: it.item_image || '',
    category_id: it.category_id,
    category_name: it.category_name || '',
    sub_category_id: it.sub_category_id,
    sub_category_name: it.sub_category_name || '',
    shop_id: it.shop_id,
    shop_name: it.shop_name || '',
    shop_image: it.shop_image || '',
  };
};

const heartIcon = require('../../assets/icons/heart.png');
const filterIcon = require('../../assets/icons/Filter.png');
const backIcon = require('../../assets/icons/back.png');
const searchIconImg = require('../../assets/icons/search.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

// ---- Product grid ----
const atta = require('../../assets/topRated/atta.png');
const chana = require('../../assets/topRated/chana.png');
const beetroot = require('../../assets/fastSelling/beatroot.png');
const banana = require('../../assets/fastSelling/bananaa.png');
const coconut = require('../../assets/fastSelling/coconut.png');

const GROCERY_PRODUCTS = [
  { id: 'g1', name: 'Aashirvaad Superior MP', sub: 'Shudh Chakki Atta, 5 kg', image: atta, tint: '#F3EAD6', rating: 4.2, price: 582, mrp: 3999, off: 34, category: 'Groceries' },
  { id: 'g2', name: 'Kedar Fab Women Silk Bl', sub: 'Whole Wheat Atta, 10 kg', image: chana, tint: '#FBEFD2', rating: 4.2, price: 582, mrp: 3999, off: 34, category: 'Groceries' },
  { id: 'g3', name: 'Amul Organic Atta (Whol', sub: 'Organic Whole Wheat, 5 kg', image: atta, tint: '#EAF5E6', rating: 4.2, price: 582, mrp: 3999, off: 34, bestseller: true, category: 'Groceries' },
  { id: 'g4', name: 'Organic Tattva Wheat Or', sub: 'Stone Ground Atta, 5 kg', image: chana, tint: '#F8E1EC', rating: 4.2, price: 582, mrp: 3999, off: 34, category: 'Groceries' },
  { id: 'g5', name: 'Pillsbury Gold Sharbati A', sub: 'Chakki Fresh Atta, 10 kg', image: atta, tint: '#FEF7D6', rating: 4.2, price: 582, mrp: 3999, off: 34, category: 'Groceries' },
  { id: 'g6', name: 'Organic Tattva Wheat Or', sub: 'Multigrain Atta, 5 kg', image: chana, tint: '#F3EAD6', rating: 4.2, price: 582, mrp: 3999, off: 34, category: 'Groceries' },
];

const VEGETABLE_PRODUCTS = [
  { id: 'v1', name: 'Fresh Beetroot', sub: 'Farm Fresh, 500 g', image: beetroot, tint: '#F8E1EC', rating: 4.3, price: 45, mrp: 70, off: 35, bestseller: true, category: 'Vegetables' },
  { id: 'v2', name: 'Raw Banana', sub: 'Green Plantain, 1 kg', image: banana, tint: '#FEF7D6', rating: 4.1, price: 59, mrp: 85, off: 30, category: 'Vegetables' },
  { id: 'v3', name: 'Tender Coconut', sub: 'Naturally Hydrating, 1 pc', image: coconut, tint: '#EAF5E6', rating: 4.5, price: 49, mrp: 65, off: 24, category: 'Vegetables' },
  { id: 'v4', name: 'Organic Beetroot', sub: 'Pesticide Free, 1 kg', image: beetroot, tint: '#F3EAD6', rating: 4.2, price: 79, mrp: 120, off: 34, category: 'Vegetables' },
  { id: 'v5', name: 'Ripe Banana', sub: 'Yelakki, 1 dozen', image: banana, tint: '#FBEFD2', rating: 4.4, price: 55, mrp: 75, off: 27, category: 'Vegetables' },
  { id: 'v6', name: 'Coconut Pack', sub: 'Pack of 3, Fresh', image: coconut, tint: '#EAF5E6', rating: 4.3, price: 135, mrp: 180, off: 25, category: 'Vegetables' },
];

// Products shown per category screen, keyed by the header title.
const PRODUCTS_BY_CATEGORY = {
  Groceries: GROCERY_PRODUCTS,
  Vegetables: VEGETABLE_PRODUCTS,
};

const ProductCard = ({ item, qty = 0, onAdd, onDec, onOpen, isInactiveShop = false }) => (
  <TouchableOpacity 
    style={[styles.card, isInactiveShop && styles.cardMuted]} 
    activeOpacity={0.9} 
    onPress={() => onOpen && onOpen(item)}
  >
    <View style={[styles.cardImage, { backgroundColor: item.tint }]}>
      <Image 
        source={item.image} 
        style={[styles.cardImageInner, isInactiveShop && styles.cardImageMuted]} 
        resizeMode="cover" 
      />

      {item.bestseller && (
        <View style={styles.bestBadge}>
          <Text style={styles.bestText}>Bestseller</Text>
        </View>
      )}

      {isInactiveShop && (
        <View style={styles.shopClosedBadge}>
          <Text style={styles.shopClosedText}>Shop Closed</Text>
        </View>
      )}

      <WishlistHeart
        entry={toWishlistEntry(item, { table_name: 'z_daily_essentials_item_lst_t', shop_id: '0' })}
        buttonStyle={styles.wishlistBtn}
        iconStyle={styles.wishlistIcon}
      />

      <View style={styles.ratingBadge}>
        <Text style={styles.ratingStar}>★</Text>
        <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
      </View>

      <View style={styles.addOnImage}>
        {qty > 0 ? (
          <View style={styles.qtyStepper}>
            <TouchableOpacity 
              style={styles.qtyBtn} 
              activeOpacity={0.7} 
              onPress={() => !isInactiveShop && onDec && onDec(item)}
              disabled={isInactiveShop}
            >
              <Text style={styles.qtySign}>−</Text>
            </TouchableOpacity>
            <Text style={styles.qtyValue}>{qty}</Text>
            <TouchableOpacity 
              style={styles.qtyBtn} 
              activeOpacity={0.7} 
              onPress={() => !isInactiveShop && onAdd && onAdd(item)}
              disabled={isInactiveShop}
            >
              <Text style={styles.qtySign}>＋</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity 
            style={[styles.addBtn, isInactiveShop && styles.addBtnMuted]} 
            activeOpacity={isInactiveShop ? 0.5 : 0.8} 
            onPress={() => !isInactiveShop && onAdd && onAdd(item)}
            disabled={isInactiveShop}
          >
            <Text style={[styles.addBtnText, isInactiveShop && styles.addBtnTextMuted]}>
              {isInactiveShop ? 'Closed' : 'ADD'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>

    <Text style={styles.cardName} numberOfLines={1}>
      {item.name}
    </Text>
    <Text style={styles.cardSub} numberOfLines={1}>
      {item.sub}
    </Text>

    <View style={styles.priceLine}>
      <Text style={styles.price}>₹{item.price}</Text>
      <Text style={styles.mrp}>₹{item.mrp.toLocaleString('en-IN')}</Text>
      <Text style={styles.off}>{item.off}% off</Text>
    </View>
  </TouchableOpacity>
);

// One left-sidebar entry (a shop filter_name, or the "All" chip). Mirrors the
// DailyNeedsCategories sidebar: image on top, label below, highlighted when active.
const SideFilterItem = ({ item, active, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.uri && !imgError ? { uri: item.uri } : sideFallback;
  return (
    <TouchableOpacity
      style={[styles.sideItem, active && styles.sideItemActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={styles.sideImageWrap}>
        <Image
          source={source}
          style={styles.sideImage}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
      </View>
      <Text style={[styles.sideLabel, active && styles.sideLabelActive]} numberOfLines={2}>
        {item.label}
      </Text>
    </TouchableOpacity>
  );
};

const GroceryItems = ({
  visible,
  onClose,
  title = 'Groceries',
  subCategoryId,
  // Shop ids (GROUP_CONCAT) + category id of the tapped Explore Category, used to
  // fetch this category's shop filter_names for the left sidebar via /getshoplist.
  shopIds,
  categoryId,
  locationId = 1,
  cart = {},
  onAdd,
  onDec,
  onRemove,
  // The signed-in customer + resolved location, needed so the in-screen cart can
  // place an order (without these the cart can't resolve the account).
  customer,
  location,
  // Navigation callback to open the Wishlist screen
  onNavigateToWishlist,
}) => {
  const insets = useSafeAreaInsets();
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  // Variant (size) picker opened by ADD on a multi-quantity product, so ADD adds
  // to the cart quickly instead of opening the full product details screen.
  const [pickerProduct, setPickerProduct] = useState(null);
  const [pickerVariant, setPickerVariant] = useState(null);
  // Items fetched from the backend for the tapped subcategory (null = not loaded yet).
  const [apiItems, setApiItems] = useState(null);
  // Shops + their filter rows (from /getshoplist) for this category, used to build
  // the left sidebar. `shops` gives each sidebar entry a nicer icon.
  const [shops, setShops] = useState([]);
  const [filters, setFilters] = useState([]);
  const [shopStatusMap, setShopStatusMap] = useState({});
  // Active left-sidebar entry: ALL_ID = every item; otherwise a filter_name whose
  // shop(s) the grid is narrowed to.
  const [activeFilter, setActiveFilter] = useState(ALL_ID);
  // Search query for filtering items
  const [searchQuery, setSearchQuery] = useState('');
  // Sort applied to the grid (Filter button) and whether its sheet is open.
  const [sortBy, setSortBy] = useState('relevance');
  const [sortOpen, setSortOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load this category's shops (+ their filter_names for the sidebar), then every
  // shop's own items combined into one grid. The items that back the grid come
  // from each shop's items table (getitemslist) — NOT the shared daily-essentials
  // table keyed by sub_category_id, which only holds a couple of rows. Falls back
  // to that shared table only when the category exposes no shop item tables.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    if (refreshKey === 0) setApiItems(null);

    const loadFromSubCategory = () => {
      if (!subCategoryId) {
        if (!cancelled) { setApiItems([]); setRefreshing(false); }
        return;
      }
      getGroceryCategoryItems(subCategoryId)
        .then(async (list) => {
          if (cancelled) return;
          
          // Extract unique shop IDs from items
          const uniqueShopIds = [...new Set(list.map(item => item.shop_id).filter(Boolean))];
          
          // If there are shops, fetch their details to enrich items with shop_name and shop_image
          if (uniqueShopIds.length > 0) {
            try {
              const { shops: shopList } = await getShopListFull({ 
                shopIds: uniqueShopIds.join(','),
                categoryId, 
                locationId
              });

              // Create a map of shop_id -> shop details
              const shopMap = {};
              shopList.forEach(shop => {
                shopMap[shop.shop_id] = {
                  shop_name: shop.shop_name,
                  shop_image: shop.shop_image,
                };
              });
              
              // Enrich items with shop details
              const enrichedList = list.map(item => ({
                ...item,
                shop_name: shopMap[item.shop_id]?.shop_name || item.shop_name || '',
                shop_image: shopMap[item.shop_id]?.shop_image || item.shop_image || '',
              }));
              
              if (!cancelled) { setApiItems(enrichedList.map(toProductCard)); setRefreshing(false); }
            } catch (e) {
              console.log('[GroceryItems] Error fetching shop details:', e.message);
              // Fallback: use items as-is
              if (!cancelled) { setApiItems(list.map(toProductCard)); setRefreshing(false); }
            }
          } else {
            // No shops, use items as-is
            if (!cancelled) { setApiItems(list.map(toProductCard)); setRefreshing(false); }
          }
        })
        .catch(e => {
          console.log('[GroceryItems] getGroceryCategoryItems error:', e.message);
          if (!cancelled) { setApiItems([]); setRefreshing(false); }
        });
    };

    // No shop ids -> nothing to scope by; show the subcategory's items only.
    if (!shopIds) {
      loadFromSubCategory();
      return () => {
        cancelled = true;
      };
    }

    getShopListFull({ shopIds, categoryId, locationId })
      .then(({ shops: shopList, filters: flt }) => {
        if (cancelled) return;
        console.log('[GroceryItems] %d shop(s), %d filter(s) for "%s"', shopList.length, flt.length, title);
        setShops(shopList);
        setFilters(flt);

        const withTables = shopList.filter(s => s.shop_items_tb_nm);
        if (withTables.length === 0) {
          loadFromSubCategory();
          return;
        }
        // Fetch every shop's items in parallel, then combine into one grid.
        Promise.all(
          withTables.map(s =>
            getItemsList(s.shop_items_tb_nm, s.shop_id)
              .then(list => list.map(it => ({ 
                ...it, 
                shop_id: it.shop_id ?? s.shop_id,
                shop_name: s.shop_name,
                shop_image: s.shop_image,
              })))
              .catch(err => {
                console.log('[GroceryItems] getItemsList error for shop', s.shop_id, err.message);
                return [];
              }),
          ),
        ).then(lists => {
          if (cancelled) return;
          const combined = lists.flat().map(toProductCard);
          console.log('[GroceryItems] combined %d item(s) across %d shop(s)', combined.length, withTables.length);
          setApiItems(combined);
          setRefreshing(false);
        });
      })
      .catch(e => {
        console.log('[GroceryItems] getShopList error:', e.message);
        if (cancelled) return;
        setShops([]);
        setFilters([]);
        loadFromSubCategory();
      });

    return () => {
      cancelled = true;
    };
  }, [visible, shopIds, categoryId, locationId, subCategoryId, title, refreshKey]);

  useEffect(() => {
    if (!visible) return;
    setActiveFilter(ALL_ID);
    setShops([]);
    setFilters([]);
  }, [visible, shopIds, categoryId, locationId, subCategoryId, title]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Prefer backend items once loaded; fall back to static demo data while loading
  // or when no subcategory id was passed.
  const products =
    apiItems != null ? apiItems : PRODUCTS_BY_CATEGORY[title] || GROCERY_PRODUCTS;

  // DEBUG: category product response + each item's shop open/closed status.
  // Logs once items are loaded and again when the shop status map arrives.
  useEffect(() => {
    if (!visible || apiItems == null) return;
    console.log(
      '[CATEGORY PRODUCTS] "%s" (sub %s, shops %s): %d item(s), %d shop status(es)',
      title, subCategoryId, shopIds, apiItems.length, Object.keys(shopStatusMap).length,
    );
    console.log('[CATEGORY PRODUCTS] shopStatusMap:', JSON.stringify(shopStatusMap));
    apiItems.forEach(p => {
      const sid = String(p.shop_id || '0');
      const st = shopStatusMap[sid];
      console.log(
        '[CATEGORY PRODUCTS]',
        JSON.stringify({
          item: p.name,
          shop_id: p.shop_id,
          sub_category: p.sub_category_name,
          price: p.price,
          status: st ? (st.is_active ? 'ACTIVE' : 'CLOSED') : 'NO SHOP STATUS (shown active)',
        }),
      );
    });
  }, [visible, apiItems, shopStatusMap, title, subCategoryId, shopIds]);

  // Calculate shop status (active/closed based on time)
  useEffect(() => {
    if (shops.length === 0) {
      setShopStatusMap({});
      return;
    }

    const statusMap = {};
    const now = new Date();
    const currentTimeHours = now.getHours();
    const currentTimeMinutes = now.getMinutes();
    const currentTime = currentTimeHours * 60 + currentTimeMinutes;

    shops.forEach(shop => {
      // Shop is INACTIVE if shop_active_status === 1, so is_active should be false
      const isInactive = shop.shop_active_status === 1 || shop.shop_active_status === '1';
      let isActive = !isInactive;
      
      // If shop is marked as active, also check operating hours
      if (isActive) {
        let isWithinOperatingHours = false;
        const timeSlots = [];
        
        if (shop.shop_open_time_1 && shop.shop_close_time_1) {
          timeSlots.push({ open: shop.shop_open_time_1, close: shop.shop_close_time_1 });
        }
        if (shop.shop_open_time_2 && shop.shop_close_time_2) {
          timeSlots.push({ open: shop.shop_open_time_2, close: shop.shop_close_time_2 });
        }
        if (shop.shop_open_time && shop.shop_close_time) {
          timeSlots.push({ open: shop.shop_open_time, close: shop.shop_close_time });
        }
        
        if (timeSlots.length > 0) {
          timeSlots.forEach(slot => {
            try {
              const timeParts = String(slot.open).split(':');
              const openHour = parseInt(timeParts[0]) || 0;
              const openMin = parseInt(timeParts[1]) || 0;
              const openTimeMinutes = openHour * 60 + openMin;
              
              const closeTimeParts = String(slot.close).split(':');
              const closeHour = parseInt(closeTimeParts[0]) || 0;
              const closeMin = parseInt(closeTimeParts[1]) || 0;
              const closeTimeMinutes = closeHour * 60 + closeMin;
              
              let isInThisSlot = false;
              if (closeTimeMinutes > openTimeMinutes) {
                isInThisSlot = currentTime >= openTimeMinutes && currentTime < closeTimeMinutes;
              } else {
                isInThisSlot = currentTime >= openTimeMinutes || currentTime < closeTimeMinutes;
              }
              
              if (isInThisSlot) {
                isWithinOperatingHours = true;
              }
            } catch (e) {
              console.log('[GroceryItems] Error parsing time slot:', e.message);
            }
          });
          isActive = isWithinOperatingHours;
        }
      }
      
      statusMap[String(shop.shop_id)] = { is_active: isActive };
      console.log('[SHOP TIMING STATUS]', {
        shopName: shop.shop_name || shop.name,
        shopId: shop.shop_id,
        openingTimes: {
          slot1: shop.shop_open_time_1,
          slot2: shop.shop_open_time_2,
          default: shop.shop_open_time,
        },
        closingTimes: {
          slot1: shop.shop_close_time_1,
          slot2: shop.shop_close_time_2,
          default: shop.shop_close_time,
        },
        currentTime: `${currentTimeHours}:${String(currentTimeMinutes).padStart(2, '0')} (${currentTime} minutes)`,
        finalStatus: isActive ? 'OPEN' : 'CLOSING',
      });
    });

    setShopStatusMap(statusMap);
  }, [shops]);

  // This category's own shop ids (the GROUP_CONCAT shop_id string from
  // getgrocerysubcategories, same shop set getshopsubcategorylist lists for this
  // subcategory), parsed into a set.
  const categoryShopIds = useMemo(
    () =>
      new Set(
        String(shopIds || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
      ),
    [shopIds],
  );

  // Build sidebar filters from distinct item sub_category_name values instead of
  // using shop-level filters. This shows "Atta", "Rice", "Dal", etc. from the items.
  const filterGroups = useMemo(() => {
    if (!products || products.length === 0) return [];
    
    const map = new Map();
    products.forEach(product => {
      const subCat = product.category || '';
      if (!subCat) return;
      
      // Group items by their sub_category_name
      if (!map.has(subCat)) {
        map.set(subCat, { name: subCat, items: [] });
      }
      map.get(subCat).items.push(product);
    });
    
    return Array.from(map.values()).map(g => ({
      name: g.name,
      itemIds: g.items.map(i => i.id),
    }));
  }, [products]);

  // Sidebar list = "All" + one entry per distinct sub_category_name from items.
  const sideEntries = [
    { id: ALL_ID, label: 'All', uri: null },
    ...filterGroups.map(g => ({ id: g.name, label: g.name, uri: null })),
  ];
  const hasSidebar = filterGroups.length > 0;

  // Grid items: everything for "All", otherwise only items matching the
  // selected sub_category_name filter.
  const activeGroup = filterGroups.find(g => g.name === activeFilter);
  let gridItems =
    activeFilter === ALL_ID || !activeGroup
      ? products
      : products.filter(p => p.category === activeFilter);
  
  // Apply search filter
  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    gridItems = gridItems.filter(p =>
      p.name.toLowerCase().includes(query) ||
      (p.category && p.category.toLowerCase().includes(query)) ||
      (p.sub && p.sub.toLowerCase().includes(query))
    );
  }

  // Apply the chosen sort (copy first: gridItems may be `products` itself).
  if (SORTERS[sortBy]) {
    gridItems = [...gridItems].sort(SORTERS[sortBy]);
  }

  // --- Variant (quantity) handling, mirroring GroceryHomeScreen ---------------
  // A product with >1 size stores each size separately under `${id}::${variantId}`.
  const isMultiVariant = p => Array.isArray(p.quantities) && p.quantities.length > 1;

  // Total units of a product across all its variants (single items: its own id).
  // Resolved through the shared helper so it matches every other screen's cart.
  const qtyForProduct = p => qtyOf(cart, p);

  // Add one chosen variant as its own cart line. The context merges the variant's
  // price/size/name and keys the line canonically (`${base}::${id}`).
  const addVariant = (p, q) => onAdd(p, q);

  // Card ADD: multi-quantity -> open the quick size picker; else add directly.
  // (Tapping the card itself still opens the full product details via onOpen.)
  const handleAddProduct = p => {
    if (isMultiVariant(p)) {
      setDetailProduct(null);
      setPickerProduct(p);
      setPickerVariant(null);
    } else {
      onAdd(p);
    }
  };

  // Card "−": removes one unit of the product's first in-cart variant (or line).
  const handleDecProduct = p => {
    const key = findCartKey(cart, p);
    if (key) onDec(key);
  };

  const entries = Object.values(cart);
  const count = entries.reduce((s, e) => s + e.qty, 0);
  const total = entries.reduce((s, e) => s + e.qty * e.item.price, 0);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="#8fccdb" barStyle="dark-content" />

        {/* Header + Search (gradient top) */}
        <LinearGradient
          colors={['#bdeefa', '#26afd1']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.topGradient, { paddingTop: insets.top + 8 }]}
        >
          <View style={styles.header}>
            <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
              <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{title}</Text>
            <TouchableOpacity 
              style={styles.headerHeart} 
              activeOpacity={0.7}
              onPress={() => {
                onClose();  // Close the modal first
                // Open Wishlist screen (using profile screen system)
                if (onNavigateToWishlist) {
                  onNavigateToWishlist('wishlist');
                }
              }}
            >
              <Image source={heartIcon} style={styles.headerHeartIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          {/* Search + Filter */}
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Image source={searchIconImg} style={styles.searchIcon} resizeMode="contain" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search here"
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#9AA5A9"
              />
            </View>
            <TouchableOpacity
              style={styles.filterBtn}
              activeOpacity={0.8}
              onPress={() => setSortOpen(true)}
            >
              <Image source={filterIcon} style={styles.filterIcon} resizeMode="contain" />
              <Text style={styles.filterText}>Filter</Text>
              {sortBy !== 'relevance' && <View style={styles.filterDot} />}
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Body: left sidebar (shop filter_names) + product grid. The sidebar only
            appears once this category's shops expose filter_names; otherwise the
            grid spans the full width as before. */}
        <View style={styles.body}>
          {apiItems == null ? (
            // Still fetching — show a spinner instead of the static fallback items.
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={TEAL} />
            </View>
          ) : (
            <>
              {hasSidebar && (
                <View style={styles.sidebarWrap}>
                  <ScrollView
                    style={styles.sidebar}
                    contentContainerStyle={styles.sidebarContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {sideEntries.map(e => (
                      <SideFilterItem
                        key={e.id}
                        item={e}
                        active={String(activeFilter) === String(e.id)}
                        onPress={() => setActiveFilter(e.id)}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}

              <ScrollView
                style={styles.grid}
                contentContainerStyle={styles.gridContent}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              >
                <View style={styles.gridWrap}>
                  {gridItems.map(item => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      qty={qtyForProduct(item)}
                      onAdd={handleAddProduct}
                      onDec={handleDecProduct}
                      onOpen={setDetailProduct}
                      isInactiveShop={shopStatusMap[String(item.shop_id || '0')] && !shopStatusMap[String(item.shop_id || '0')].is_active}
                    />
                  ))}
                </View>
                {gridItems.length === 0 && (
                  <Text style={styles.emptyText}>
                    {products.length === 0
                      ? 'No items available in this category.'
                      : 'No items for this filter.'}
                  </Text>
                )}
              </ScrollView>
            </>
          )}
        </View>

        {/* Floating cart bar */}
        <CartBar entries={entries} count={count} total={total} onPress={() => setCartOpen(true)} />

        <DailyNeedsCart
          visible={cartOpen}
          onClose={() => setCartOpen(false)}
          entries={entries}
          onInc={onAdd}
          onDec={onDec}
          onRemove={onRemove}
          customer={customer}
          location={location}
        />

        {/* Product details */}
        <ProductDetails
          visible={!!detailProduct}
          product={detailProduct}
          related={detailProduct ? products.filter(p => p.id !== detailProduct.id) : []}
          wishlistSource={{ table_name: 'z_grocery_item_lst_t' }}
          onClose={() => setDetailProduct(null)}
          onOpen={setDetailProduct}
          cart={cart}
          onAdd={onAdd}
          onDec={onDec}
          onAddVariant={addVariant}
          onRemove={onRemove}
          shopStatusMap={shopStatusMap}
          cartEntries={Object.values(cart)}
          cartCount={Object.values(cart).reduce((s, e) => s + e.qty, 0)}
          cartTotal={Object.values(cart).reduce((s, e) => s + (Number(e.item.price) || 0) * e.qty, 0)}
          onCartPress={() => setCartOpen(true)}
        />

        {/* Sort sheet — opened by the Filter button. Tapping an option applies it. */}
        <Modal
          visible={sortOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setSortOpen(false)}
        >
          <TouchableOpacity
            style={styles.variantOverlay}
            activeOpacity={1}
            onPress={() => setSortOpen(false)}
          >
            <TouchableOpacity activeOpacity={1} onPress={() => {}}>
              <SafeAreaView style={styles.variantSheet}>
                <View style={styles.variantHeader}>
                  <Text style={styles.variantTitle}>Sort by</Text>
                  <TouchableOpacity activeOpacity={0.7} onPress={() => setSortOpen(false)}>
                    <Text style={styles.variantClose}>✕</Text>
                  </TouchableOpacity>
                </View>
                {SORT_OPTIONS.map(opt => {
                  const selected = sortBy === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.variantOption, selected && styles.variantOptionSelected]}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSortBy(opt.key);
                        setSortOpen(false);
                      }}
                    >
                      <View style={[styles.variantRadio, selected && styles.variantRadioOn]}>
                        {selected && <Text style={styles.variantRadioTick}>✓</Text>}
                      </View>
                      <Text style={styles.variantMeasure}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </SafeAreaView>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Variant (size) picker — opened by ADD on a multi-quantity product. */}
        {pickerProduct && isMultiVariant(pickerProduct) && (
          <Modal
            visible
            transparent
            animationType="slide"
            onRequestClose={() => setPickerProduct(null)}
          >
            <View style={styles.variantOverlay}>
              <SafeAreaView style={styles.variantSheet}>
                <View style={styles.variantHeader}>
                  <Text style={styles.variantTitle} numberOfLines={1}>
                    {pickerProduct.name}
                  </Text>
                  <TouchableOpacity activeOpacity={0.7} onPress={() => setPickerProduct(null)}>
                    <Text style={styles.variantClose}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.variantList}>
                  {pickerProduct.quantities.map(q => {
                    const selected = pickerVariant?.id === q.id;
                    return (
                      <TouchableOpacity
                        key={q.id}
                        style={[styles.variantOption, selected && styles.variantOptionSelected]}
                        activeOpacity={0.8}
                        onPress={() => setPickerVariant(q)}
                      >
                        <View style={[styles.variantRadio, selected && styles.variantRadioOn]}>
                          {selected && <Text style={styles.variantRadioTick}>✓</Text>}
                        </View>
                        <View style={styles.variantInfo}>
                          <Text style={styles.variantMeasure}>{q.measurement_type}</Text>
                          {Number(q.discount_percentage) > 0 && (
                            <View style={styles.variantPriceRow}>
                              <Text style={styles.variantMrp}>₹{q.actual_price}</Text>
                              <Text style={styles.variantOff}>{q.discount_percentage}% OFF</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.variantPrice}>₹{q.selling_price}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <TouchableOpacity
                  style={[styles.variantAddBtn, !pickerVariant && styles.variantAddBtnOff]}
                  activeOpacity={0.85}
                  disabled={!pickerVariant}
                  onPress={() => {
                    addVariant(pickerProduct, pickerVariant);
                    setPickerProduct(null);
                    setPickerVariant(null);
                  }}
                >
                  <Text style={styles.variantAddText}>Add to Cart</Text>
                </TouchableOpacity>
              </SafeAreaView>
            </View>
          </Modal>
        )}
      </View>
    </Modal>
  );
};

export default GroceryItems;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Header ----
  topGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: 12,
  },
  backArrow: {
    height: wp('4%'),
    width: wp('4%'),
    tintColor: TEAL,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: TEAL,
    marginLeft: 14,
  },
  headerHeart: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerHeartIcon: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: TEAL,
  },

  // ---- Search + Filter ----
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: 14,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#bdeefa',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: hp('4.6%'),
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#0785a5',
  },
  searchIcon: {
    height: wp('4%'),
    width: wp('4%'),
    marginRight: 8,
    tintColor: '#0785a5',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333333',
    padding: 0,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#bdeefa',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: hp('4.6%'),
    borderWidth: 1,
    borderColor: '#0785a5',
  },
  filterIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    marginRight: 6,
    tintColor: '#0785a5',
  },
  filterText: {
    fontSize: 14,
    color: '#797878',
    fontWeight: '600',
  },
  // Shown on the Filter button while a non-default sort is active.
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: GREEN,
    marginLeft: 5,
  },

  // ---- Body (sidebar + grid) ----
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ---- Left sidebar (shop filter_names) ----
  // Fixed-width wrapper clamps the column (a bare ScrollView in a row grows to
  // its content width).
  sidebarWrap: {
    width: wp('22%'),
    flexGrow: 0,
    flexShrink: 0,
    overflow: 'hidden',
    backgroundColor: '#F6F8F9',
  },
  sidebar: {
    flex: 1,
  },
  sidebarContent: {
    paddingVertical: 10,
    paddingBottom: hp('12%'),
  },
  sideItem: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  sideItemActive: {
    backgroundColor: '#a5e7fc',
  },
  sideImageWrap: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: 8,
    overflow: 'hidden',
  },
  sideImage: {
    width: '100%',
    height: '100%',
  },
  sideLabel: {
    fontSize: 11,
    color: '#666666',
    marginTop: 6,
    textAlign: 'center',
  },
  sideLabelActive: {
    color: TEAL,
    fontWeight: '700',
  },

  // ---- Product grid ----
  grid: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: wp('2.5%'),
    paddingTop: 12,
    paddingBottom: hp('12%'),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  emptyText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 14,
    marginTop: hp('6%'),
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: 7,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardMuted: {
    opacity: 0.65,
    borderColor: '#E0E0E0',
  },
  cardImage: {
    width: '100%',
    height: wp('34%'),
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImageInner: {
    width: '100%',
    height: '100%',
  },
  cardImageMuted: {
    opacity: 0.75,
  },
  shopClosedBadge: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -50 }, { translateY: -12 }],
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  shopClosedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  bestBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#05848F',
    borderTopLeftRadius: 10,
    borderBottomRightRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: hp('0.4%'),
  },
  bestText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  wishlistIcon: {
    width: wp('3.6%'),
    height: wp('3.6%'),
    tintColor: '#9E9E9E',
  },
  ratingBadge: {
    position: 'absolute',
    left: wp('1%'),
    bottom: hp('0.6%'),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: wp('1.4%'),
    paddingVertical: hp('0.2%'),
  },
  ratingStar: {
    fontSize: wp('2.6%'),
    color: '#2E7D32',
    marginRight: wp('0.6%'),
  },
  ratingText: {
    fontSize: wp('2.4%'),
    fontWeight: '700',
    color: '#2E7D32',
  },
  addOnImage: {
    position: 'absolute',
    right: wp('1%'),
    bottom: hp('0.6%'),
  },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 8,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.4%'),
    backgroundColor: '#FFFFFF',
  },
  addBtnMuted: {
    borderColor: '#CCCCCC',
    backgroundColor: '#F5F5F5',
  },
  addBtnText: {
    fontSize: wp('2.6%'),
    fontWeight: '700',
    color: GREEN,
  },
  addBtnTextMuted: {
    color: '#CCCCCC',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  qtyBtn: {
    paddingHorizontal: wp('1.6%'),
    paddingVertical: hp('0.3%'),
  },
  qtySign: {
    fontSize: wp('3%'),
    fontWeight: '700',
    color: GREEN,
  },
  qtyValue: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: wp('3%'),
    fontWeight: '700',
    color: GREEN,
  },
  cardName: {
    fontSize: wp('3%'),
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: hp('1%'),
  },
  cardSub: {
    fontSize: wp('2.4%'),
    color: '#8A8A8A',
    marginTop: hp('0.2%'),
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 5,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  mrp: {
    fontSize: 11,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 4,
  },
  off: {
    fontSize: 11,
    fontWeight: '700',
    color: GREEN,
    marginLeft: 4,
  },

  // ---- Variant (size) picker modal ----
  variantOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  variantSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: wp('5%'),
    paddingTop: 16,
    paddingBottom: hp('3%'),
    maxHeight: hp('60%'),
  },
  variantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  variantTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginRight: 12,
  },
  variantClose: {
    fontSize: 18,
    color: '#888888',
    paddingHorizontal: 4,
  },
  variantList: {
    flexGrow: 0,
    marginBottom: hp('1%'),
  },
  variantOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    marginBottom: 10,
  },
  variantOptionSelected: {
    borderColor: TEAL,
    backgroundColor: '#E9F6FA',
  },
  variantRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#C4C4C4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  variantRadioOn: {
    borderColor: TEAL,
    backgroundColor: TEAL,
  },
  variantRadioTick: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  variantInfo: {
    flex: 1,
  },
  variantMeasure: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  variantPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  variantMrp: {
    fontSize: 12,
    color: '#999999',
    textDecorationLine: 'line-through',
    marginRight: 8,
  },
  variantOff: {
    fontSize: 12,
    color: GREEN,
    fontWeight: '700',
  },
  variantPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginLeft: 10,
  },
  variantAddBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: hp('2%'),
  },
  variantAddBtnOff: {
    backgroundColor: '#BBBBBB',
    opacity: 0.6,
  },
  variantAddText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
