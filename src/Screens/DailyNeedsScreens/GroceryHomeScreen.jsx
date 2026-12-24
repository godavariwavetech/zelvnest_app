import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ImageBackground,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import GroceryProductsScreen from './DailyNeedsCategories';
import CategoryShops from './CategoryShops';
import GroceryItems from './GroceryItems';
import ProductDetails from './ProductDetails';
import { getSubCategories } from '../../api/categories';
import {
  getShopList,
  getItemsList,
  getShopListFull,
  searchAll,
  getSearchShopIds,
} from '../../api/catalog';
import { getBanners, filterBanners } from '../../api/banners';
import { BANNER_TYPE, BANNER_CATEGORY } from '../../api/config';
import BannerCarousel from '../../components/BannerCarousel';
import RemoteImage from '../../components/RemoteImage';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';
import AnimatedSearchInput from '../../components/AnimatedSearchInput';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { setCategoryMap, getCategoryName } from '../../context/CategoryContext';
import { qtyOf, findCartKey } from '../../utils/groceryCart';
import { createGuardedAdd } from '../../utils/guardedCartAdd';
import {
  isItemUnavailable,
  isVariantAvailable,
  UNAVAILABLE_LABEL,
} from '../../utils/availability';
import { useAvailabilityRefresh } from '../../hooks/useAvailabilityRefresh';

// "Explore Categories" source: the admin-managed master subcategory list from
// sub_category_tbl for category_id 2 = "daily essentials" (via /getgrocerysubcategories);
// location_id 1 for now. (Not shop_subcategory_list_t, which lists every distinct
// subcategory across shops and bloats the section.)
const GROCERY_CATEGORY_ID = 2;
const LOCATION_ID = 1;
// The grocery shop whose products fill the Fast selling / Top Rated / Recently
// Watched sections (shop_list_t, category 2). Matched by name from /getshoplist.
const GROCERY_SHOP_NAME = 'Grocery Super Store';

const homeBottomCardBg = require('../../assets/homeBottomCardBg.png');

// Bundled category icons, also used as fallbacks when the API image is missing/broken.
const CATEGORY_ICONS = {
  groceries: require('../../assets/categoryImages/groceries.png'),
  vegetables: require('../../assets/categoryImages/vegitables.png'),
  meat: require('../../assets/categoryImages/meat.png'),
  water: require('../../assets/categoryImages/water.png'),
};

// Fallback image for a product card when its remote image is empty or broken.
const productFallback = require('../../assets/categoryImages/groceries.png');

// Background colors for each category image (cycles through these)
const CATEGORY_COLORS = [
  '#fbe6cf04', // Warm peachy
  '#ffe7e705', // Soft green
  '#affdbc05', // Light pink
  '#90e7ef04', // Mint green
  '#FEF7D6', // Light yellow
  '#F3EAD6', // Warm beige
];

// Pick a bundled fallback icon for an API subcategory by matching its name.
// This is an IMAGE fallback for a real backend category whose `sub_category_image`
// is empty or fails to load — never a stand-in for the category itself.
const fallbackIconFor = name => {
  const n = (name || '').toLowerCase();
  if (n.includes('water')) return CATEGORY_ICONS.water;
  if (n.includes('meat')) return CATEGORY_ICONS.meat;
  if (n.includes('vegetable')) return CATEGORY_ICONS.vegetables;
  return CATEGORY_ICONS.groceries;
};


const SectionHeader = ({ title }) => (
  <View style={styles.sectionHeaderContainer}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.sectionDivider} />
  </View>
);

const CategoryCard = ({ item, onPress }) => {
  return (
    <TouchableOpacity style={styles.categoryItem} activeOpacity={0.8} onPress={onPress}>
      <View style={[styles.categoryCircle, { backgroundColor: item.tint }]}>
        {/* Remote API image; the bundled icon only if it's empty or fails to load. */}
        <RemoteImage uri={item.uri?.uri} fallback={item.fallback} style={styles.categoryImage} resizeMode="contain" />
      </View>
      <Text style={styles.categoryLabel} numberOfLines={1}>
        {item.label}
      </Text>
    </TouchableOpacity>
  );
};

const ProductCard = ({ item, qty = 0, onAdd, onDec, onOpen, style, wishlistSource, compact = false }) => {
  // Inactive in this shop (every variant's active_status is '1'). The card is
  // still rendered with its real name, image and price — only ordering stops.
  const unavailable = isItemUnavailable(item);
  return (
  <TouchableOpacity
    style={[styles.productCard, style]}
    activeOpacity={0.9}
    onPress={() => onOpen && onOpen(item)}
  >
    {/* Image + overlays */}
    <View style={[styles.productImage, { backgroundColor: item.tint }]}>
      <RemoteImage
        uri={item.image?.uri}
        fallback={productFallback}
        style={styles.productImageInner}
      />

      {/* On narrow (3-column) cards the rating moves to the top-left so it can't
          collide with the ADD / stepper control along the bottom edge. */}
      <View style={[styles.ratingBadge, compact && styles.ratingBadgeTop]}>
        <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
        <Text style={styles.ratingStar}>★</Text>
      </View>

      <WishlistHeart
        entry={toWishlistEntry(item, wishlistSource)}
        buttonStyle={styles.wishlistBtn}
        iconStyle={styles.wishlistIcon}
      />

      {/* ADD / quantity control — bottom-right, opposite the rating badge.
          onAdd/onDec are bound to this product by the parent (which opens the
          variant picker for multi-quantity items). */}
      <View style={styles.addOnImage}>
        {qty > 0 ? (
          <View style={styles.qtyStepper}>
            <TouchableOpacity
              style={styles.qtyBtn}
              activeOpacity={0.7}
              onPress={() => onDec && onDec()}
            >
              <Text style={styles.qtySign}>−</Text>
            </TouchableOpacity>
            <Text style={styles.qtyValue}>{qty}</Text>
            <TouchableOpacity
              style={styles.qtyBtn}
              activeOpacity={unavailable ? 1 : 0.7}
              disabled={unavailable}
              onPress={() => onAdd && onAdd()}
            >
              <Text style={[styles.qtySign, unavailable && styles.addBtnTextDisabled]}>＋</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.addBtn, unavailable && styles.addBtnDisabled]}
            activeOpacity={unavailable ? 1 : 0.8}
            disabled={unavailable}
            onPress={() => onAdd && onAdd()}
          >
            <Text style={[styles.addBtnText, unavailable && styles.addBtnTextDisabled]}>ADD</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>

    {/* Name */}
    <Text style={styles.productName} numberOfLines={1}>
      {item.name}
    </Text>

    {/* Inactive in this shop — shown in search results and rails alike. */}
    {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}

    {/* Price */}
    <View style={styles.priceBlock}>
      <View style={styles.priceLine}>
        <Text style={styles.price}>₹{item.price}</Text>
        <Text style={styles.mrp}>MRP ₹{item.mrp}</Text>
      </View>
      <Text style={styles.off}>{item.off}% OFF</Text>
    </View>
  </TouchableOpacity>
  );
};

// Map a grouped /getitemslist row into the ProductCard shape, pricing from its
// first quantity variant (keeps the full `quantities` for later selection).
// Use item_name as id for consistency with Add More items
const toGroceryProduct = (it, rating, minimumOrder = 0) => {
  const q = (it.quantities && it.quantities[0]) || {};
  return {
    id: it.item_name, // Use item_name for consistency with cart lookups
    name: it.item_name,
    image: it.item_image ? { uri: it.item_image } : null,
    tint: '#EAF5E6',
    rating: Number(rating) || 4.2,
    price: Number(q.selling_price) || 0,
    mrp: Number(q.actual_price) || 0,
    off: Number(q.discount_percentage) || 0,
    measurement: q.measurement_type || '',
    // Fields consumed by ProductDetails: pack size, description and veg flag.
    sub: q.measurement_type || '',
    description: it.item_description || '',
    veg: String(it.filter_one || '').toLowerCase().includes('non')
      ? false
      : true,
    // Real pack size, so the cart shows the actual measurement (not a hashed one)
    // and doesn't rescale the price.
    quantity: q.measurement_type || '',
    quantities: it.quantities || [],
    // Backend identifiers carried through so Place Order can build the order +
    // sub-order rows (order_lst_t / sub_orders_items_t) for this product.
    item_id: it.item_id,
    item_name: it.item_name, // Include for consistency
    item_image: it.item_image || '',
    item_description: it.item_description || '',
    category_id: it.category_id,
    category_name: it.category_name || '',
    sub_category_id: it.sub_category_id,
    sub_category_name: it.sub_category_name || '',
    shop_id: it.shop_id,
    filter_one: it.filter_one || '',
    admin_percentage: it.admin_percentage,
    minimum_order: minimumOrder,
    // Include category field for cart grouping (look up canonical category by sub_category_id)
    category: getCategoryName(it),
  };
};

const GroceryScreen = ({ 
  onOpenCart,
  cart = {}, 
  onAdd, 
  onDec, 
  onRemove, 
  onClear, 
  customer, 
  location, 
  onOpenProfileScreen 
}) => {
  // Keeps the variant sheet's Add to Cart button clear of the system navigation bar
  // (gesture bar / 3-button nav).
  const insets = useSafeAreaInsets();
  const variantSheetPad = { paddingBottom: Math.max(insets.bottom, 12) + 16 };
  const [showProducts, setShowProducts] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('c1');
  // "Explore Categories" fetched from the backend (subcategories of daily essentials).
  const [subCategories, setSubCategories] = useState([]);
  // Promo banners fetched from the backend (banners_lst_t for this location).
  const [banners, setBanners] = useState([]);
  // Products of GROCERY_SHOP_NAME -> Fast selling / Top Rated / Recently Watched.
  const [shopItems, setShopItems] = useState([]);
  const [shopRating, setShopRating] = useState(4.2);
  // The grocery shop's items table — carried onto each product's wishlist entry.
  const [shopTable, setShopTable] = useState('');
  // Grocery shop's minimum order requirement
  const [shopMinimumOrder, setShopMinimumOrder] = useState(0);
  // Search bar state
  const [searchQuery, setSearchQuery] = useState('');
  // Catalog-wide search results (/search_allitems): shops AND products from every
  // shop at this location, not just the rails already on screen. `null` = no
  // search running.
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  // Bumped by Retry; the query itself is unchanged, so this is what re-runs the
  // effect after a failure.
  const [searchRetry, setSearchRetry] = useState(0);
  const trimmedQuery = searchQuery.trim();
  // Below this the API isn't worth calling; the local rail filter still applies.
  const searchActive = trimmedQuery.length >= 2;

  // Debounced catalog search. Every keystroke would otherwise fire a UNION over
  // nine tables, so wait for a pause and drop any answer that arrives after the
  // query has moved on.
  useEffect(() => {
    if (!searchActive) {
      setSearchResults(null);
      setSearching(false);
      setSearchFailed(false);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    setSearchFailed(false);
    const timer = setTimeout(() => {
      searchAll(trimmedQuery, LOCATION_ID)
        .then(async res => {
          if (cancelled) return;
          // /search_allitems is not category-scoped, so its shop hits include
          // food restaurants too. Resolve them all in ONE /getshoplist call
          // against this tab's category: shops outside it come back empty and
          // drop out, and the rows that remain carry shop_items_tb_nm — which is
          // what decides where a tapped shop opens.
          let shopRows = [];
          const ids = res.shops.map(s => String(s.id)).filter(Boolean);
          if (ids.length) {
            try {
              const { shops } = await getShopListFull({
                shopIds: ids.join(','),
                categoryId: GROCERY_CATEGORY_ID,
                locationId: LOCATION_ID,
              });
              shopRows = shops;
            } catch (e) {
              console.log('[GROCERY] search shop resolve error:', e.message);
            }
          }
          if (cancelled) return;
          setSearchResults({ ...res, shopRows });
        })
        .catch(e => {
          console.log('[GROCERY] searchAll error:', e.message);
          if (!cancelled) {
            setSearchResults(null);
            setSearchFailed(true);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery, searchActive, searchRetry]);

  // Filtered products based on search query
  const getFilteredProducts = (products) => {
    if (!searchQuery.trim()) return products;
    const query = searchQuery.toLowerCase();
    return products.filter(product =>
      product.name.toLowerCase().includes(query) ||
      (product.category_name && product.category_name.toLowerCase().includes(query)) ||
      (product.sub_category_name && product.sub_category_name.toLowerCase().includes(query))
    );
  };

  // Filtered categories based on search query
  const getFilteredCategories = (categories) => {
    if (!searchQuery.trim()) return categories;
    const query = searchQuery.toLowerCase();
    return categories.filter(cat =>
      cat.label.toLowerCase().includes(query)
    );
  };
  // Variant picker: the product whose quantities are being chosen, + the selection.
  const [variantProduct, setVariantProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  // Product whose details modal is open (Fast selling / Top Rated / Recently Watched).
  const [detailProduct, setDetailProduct] = useState(null);
  // True until the screen's first data loads. Nothing is rendered from a static
  // array at any point: the sections show a spinner, then either live rows, a
  // real empty state, or an error state with Retry.
  const [loading, setLoading] = useState(true);
  // Per-section failure flags, so a banner outage doesn't blank the categories.
  const [subCatError, setSubCatError] = useState(false);
  const [productsError, setProductsError] = useState(false);
  // Bumped by Retry to re-run the whole load.
  const [reloadKey, setReloadKey] = useState(0);

  // Silent reload of the product sections every minute and on returning to the
  // app (no spinner; the full reload above stays for first load / retry), so a
  // shop or product that opens or closes while this screen is open is shown
  // with the backend's current availability.
  const refreshShopItems = useCallback(() => {
    getShopList({ shopIds: 0, categoryId: GROCERY_CATEGORY_ID, locationId: LOCATION_ID })
      .then(shops => {
        const shop =
          shops.find(s => s.shop_name === GROCERY_SHOP_NAME) ||
          shops.find(s => s.shop_items_tb_nm);
        if (!shop) return undefined;
        return getItemsList(shop.shop_items_tb_nm, shop.shop_id).then(items => setShopItems(items));
      })
      .catch(e => console.log('[GROCERY] availability refresh error:', e.message));
  }, []);
  useAvailabilityRefresh(!loading, refreshShopItems);
  const retryLoad = () => setReloadKey(k => k + 1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSubCatError(false);
    setProductsError(false);

    const subP = getSubCategories(GROCERY_CATEGORY_ID, LOCATION_ID)
      .then(list => {
        if (!cancelled) {
          setSubCategories(list);
          // Initialize the category mapping for all screens
          setCategoryMap(list);
        }
      })
      .catch(e => {
        console.log('[GROCERY] getSubCategories error:', e.message);
        if (!cancelled) {
          setSubCategories([]);
          setSubCatError(true);
        }
      });
    const bannerP = getBanners(LOCATION_ID)
      .then(list => {
        if (!cancelled) setBanners(list);
      })
      // Banners are decorative: on failure the carousel is simply not rendered.
      .catch(e => {
        console.log('[GROCERY] getBanners error:', e.message);
        if (!cancelled) setBanners([]);
      });
    // Load the grocery shop's products for the three product sections.
    const shopP = getShopList({ shopIds: 0, categoryId: GROCERY_CATEGORY_ID, locationId: LOCATION_ID })
      .then(shops => {
        const shop =
          shops.find(s => s.shop_name === GROCERY_SHOP_NAME) ||
          shops.find(s => s.shop_items_tb_nm);
        // No grocery shop at this location is a legitimate empty result, not an
        // error — the product sections render their empty state.
        if (!shop) {
          if (!cancelled) setShopItems([]);
          return undefined;
        }
        if (!cancelled) {
          setShopRating(Number(shop.shop_rating) || 0);
          setShopTable(shop.shop_items_tb_nm || '');
          setShopMinimumOrder(Number(shop.minimum_order) || 0);
        }
        return getItemsList(shop.shop_items_tb_nm, shop.shop_id).then(items => {
          if (!cancelled) setShopItems(items);
        });
      })
      .catch(e => {
        console.log('[GROCERY] shop items error:', e.message);
        if (!cancelled) {
          setShopItems([]);
          setProductsError(true);
        }
      });

    // Once all three initial fetches settle, drop the loading spinner.
    Promise.allSettled([subP, bannerP, shopP]).then(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Live products from the grocery shop, sorted differently per section. When the
  // shop returns nothing these stay empty and the sections say so.
  const mappedProducts = shopItems.map(it => toGroceryProduct(it, shopRating, shopMinimumOrder));
  const fastSellingItems = [...mappedProducts].sort((a, b) => b.off - a.off);
  const topRatedItems = [...mappedProducts].sort((a, b) => b.price - a.price);
  const recentlyWatchedItems = mappedProducts;
  // One wording for all three product rails: a search with no hit reads
  // differently from a shop that genuinely has no items listed.
  const productsEmptyMessage = searchQuery.trim()
    ? `No products match "${searchQuery.trim()}".`
    : 'No products listed for this store yet.';

  // "People also Bought" for the open product: same-subcategory items first,
  // then the rest of the shop's items, excluding the product itself.
  const relatedProducts = (() => {
    if (!detailProduct) return [];
    const others = recentlyWatchedItems.filter(p => p.id !== detailProduct.id);
    const sub = detailProduct.sub_category_id;
    const same = sub != null ? others.filter(p => p.sub_category_id === sub) : [];
    const rest = others.filter(p => !same.includes(p));
    return [...same, ...rest].slice(0, 10);
  })();

  // API subcategories mapped into card items. Each card also has a bundled
  // `fallback` icon used when its own remote image is empty/broken.
  const categoryItems = subCategories.map((c, index) => ({
    id: c.sub_category_id ?? c.id,
    label: c.sub_category_name,
    uri: c.sub_category_image ? { uri: c.sub_category_image } : null,
    fallback: fallbackIconFor(c.sub_category_name),
    tint: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    // Ids used to fetch this category's data on tap.
    subCategoryId: c.sub_category_id,
    categoryId: c.category_id,
    shopIds: c.shop_id, // GROUP_CONCAT of shop ids in this subcategory
  }));
  // Tapped Explore Category -> its shops listing (CategoryShops).
  const [showCategoryShops, setShowCategoryShops] = useState(false);
  const [selectedCategoryTitle, setSelectedCategoryTitle] = useState('');
  const [selectedShopIds, setSelectedShopIds] = useState(null);
  const [selectedShopCategoryId, setSelectedShopCategoryId] = useState(null);
  // Grocery & Vegetables skip the shops list and open their products directly,
  // with a left sidebar of the category's shop filter_names (from /getshoplist).
  const [showCategoryItems, setShowCategoryItems] = useState(false);
  const [categoryItemsTitle, setCategoryItemsTitle] = useState('');
  const [categoryItemsSubId, setCategoryItemsSubId] = useState(null);
  const [categoryItemsShopIds, setCategoryItemsShopIds] = useState(null);
  const [categoryItemsCategoryId, setCategoryItemsCategoryId] = useState(null);

  // Split the fetched banners into their UI slots for this (daily essentials) tab.
  // Each falls back to its bundled image (via BannerCarousel) when none exist.
  const mainBanners = filterBanners(banners, {
    type: BANNER_TYPE.MAIN,
    categoryId: BANNER_CATEGORY.DAILY_ESSENTIALS,
  });
  const offerBanners = filterBanners(banners, {
    type: BANNER_TYPE.OFFER,
    categoryId: BANNER_CATEGORY.DAILY_ESSENTIALS,
  });

  const openProducts = catId => {
    setSelectedCategory(catId);
    setShowProducts(true);
  };

  // Clear-cart confirmation when mixing water with other products (shared helper).
  const guardedAdd = createGuardedAdd({ cart, onAdd, onClear });

  // --- Variant (quantity) selection for multi-quantity products ---------------
  // A product with >1 quantity stores each variant separately in the cart under
  // a `${product.id}::${variant.id}` key, so sizes don't collapse into one line.
  const isMultiVariant = p => Array.isArray(p.quantities) && p.quantities.length > 1;

  // Total units of a product across all its variants (single items: its own id).
  // Resolved through the shared helper so it matches every other screen's cart.
  const qtyForProduct = p => qtyOf(cart, p);

  // Build a cart line for one chosen variant and add it. The context merges the
  // variant's price/size/name and keys the line canonically (`${base}::${id}`).
  const addVariant = (p, q) => guardedAdd(p, q);

  // ADD tap: multi-quantity -> open picker; otherwise add the product directly.
  const handleAddProduct = p => {
    // Guarded here as well as in CartContext.add, so the variant picker never
    // opens on a product with nothing orderable left.
    if (isItemUnavailable(p)) return;
    if (isMultiVariant(p)) {
      // Close the details modal first so the variant picker isn't stacked under it.
      setDetailProduct(null);
      setVariantProduct(p);
      setSelectedVariant(null);
    } else {
      guardedAdd(p);
    }
  };

  // "-" on a product removes one unit of its first in-cart variant (or the single
  // line). The shared helper resolves the exact storage key to decrement.
  const handleDecProduct = p => {
    const key = findCartKey(cart, p);
    if (key) onDec && onDec(key);
  };

  // Explore Category tap. Grocery & Vegetables jump straight to their products
  // (items from every shop tagged with that subcategory); the others open their
  // shops listing (CategoryShops) from shop_list_t.
  const openCategory = cat => {
    console.log('[GROCERY] category tapped:', {
      label: cat.label,
      subCategoryId: cat.subCategoryId,
      categoryId: cat.categoryId,
      shopIds: cat.shopIds,
    });
    const name = String(cat.label || '').trim().toLowerCase();
    if (name === 'grocery' || name === 'vegetables') {
      setCategoryItemsTitle(cat.label);
      setCategoryItemsSubId(cat.subCategoryId);
      setCategoryItemsShopIds(cat.shopIds);
      setCategoryItemsCategoryId(cat.categoryId);
      setShowCategoryItems(true);
      return;
    }
    setSelectedCategoryTitle(cat.label);
    setSelectedShopIds(cat.shopIds);
    setSelectedShopCategoryId(cat.categoryId);
    setShowCategoryShops(true);
  };

  // CategoryShops picks the screen a tapped shop opens by matching its TITLE
  // ('water' -> WaterTins, 'meat' -> MeatShopItems, else ShopItems). A search
  // result has no category label, so derive one from the shop's own items table
  // — otherwise a water plant called "Sri Aqua" would open as a plain item grid
  // and lose the tin / water-type picker.
  const titleForItemsTable = table => {
    const t = String(table || '').toLowerCase();
    if (t.includes('water')) return 'Water Store';
    if (t.includes('meat')) return 'Meat';
    return '';
  };

  // Search hit -> the existing CategoryShops listing, the same route a category
  // tap takes. Nothing new is navigated to; only the shop ids differ.
  const openShopHit = hit => {
    const row = (searchResults?.shopRows || []).find(
      s => String(s.shop_id) === String(hit.id),
    );
    setSelectedCategoryTitle(titleForItemsTable(row?.shop_items_tb_nm) || hit.name);
    setSelectedShopIds(String(hit.id));
    setSelectedShopCategoryId(GROCERY_CATEGORY_ID);
    setShowCategoryShops(true);
  };

  // A product hit answers "who sells this": /getsearchshoplist maps the item
  // name + its table to the shops carrying it, then the same listing opens on
  // just those shops.
  const openProductHit = async hit => {
    try {
      const { shopIds, categoryId } = await getSearchShopIds({
        tableName: hit.tableName,
        searchText: hit.name,
        locationId: LOCATION_ID,
      });
      if (!shopIds) {
        Alert.alert('Not available', `No shop near you is selling ${hit.name} right now.`);
        return;
      }
      setSelectedCategoryTitle(hit.name);
      setSelectedShopIds(shopIds);
      setSelectedShopCategoryId(categoryId ?? GROCERY_CATEGORY_ID);
      setShowCategoryShops(true);
    } catch (e) {
      console.log('[GROCERY] openProductHit error:', e.message);
      Alert.alert('Search failed', 'Could not open this product. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeContainer} edges={['bottom']}>
      <View style={styles.content}>
      {/* SEARCH BAR */}
      <View style={styles.searchBarContainer}>
        <AnimatedSearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholders={[
            'Search for items...',
            'Find grocery stores...',
            'Browse vegetables...',
            'Discover deals...',
          ]}
          style={styles.searchBar}
        />
      </View>

      {/* SEARCH RESULTS — shops and products from the whole catalog
          (/search_allitems), not just the rails below. Drawn as an overlay over
          the browse content rather than replacing it, so the modals further down
          stay mounted and the page layout is untouched when the query clears. */}
      {searchActive && (
        <View style={styles.searchOverlay}>
          {searching && !searchResults ? (
            <LoadingState color={TEAL} style={styles.loader} />
          ) : searchFailed ? (
            <ErrorState
              message="Could not search right now."
              onRetry={() => setSearchRetry(n => n + 1)}
            />
          ) : (
            /* A plain View, not a ScrollView: this screen already sits inside
               HomeScreen's ScrollView and nesting another vertical one breaks
               scrolling. */
            <View style={styles.searchOverlayContent}>
              {/* Shops */}
              {!!searchResults?.shopRows?.length && (
                <>
                  <Text style={styles.searchSectionTitle}>
                    Shops ({searchResults.shopRows.length})
                  </Text>
                  {searchResults.shopRows.map(row => (
                    <TouchableOpacity
                      key={`shop-${row.shop_id}`}
                      style={styles.searchRow}
                      activeOpacity={0.7}
                      onPress={() => openShopHit({ id: row.shop_id, name: row.shop_name })}
                    >
                      {row.shop_image ? (
                        <Image source={{ uri: row.shop_image }} style={styles.searchThumb} />
                      ) : (
                        <View style={styles.searchThumbFallback}>
                          <Text style={styles.searchThumbGlyph}>🏪</Text>
                        </View>
                      )}
                      <View style={styles.searchRowText}>
                        <Text style={styles.searchRowName} numberOfLines={1}>
                          {row.shop_name}
                        </Text>
                        <Text style={styles.searchRowMeta} numberOfLines={1}>
                          {row.shop_address || 'Shop'}
                        </Text>
                      </View>
                      <Text style={styles.searchRowChevron}>›</Text>
                    </TouchableOpacity>
                  ))}
                </>
              )}

              {/* Products */}
              {!!searchResults?.products?.length && (
                <>
                  <Text style={styles.searchSectionTitle}>
                    Products ({searchResults.products.length})
                  </Text>
                  {searchResults.products.map(hit => (
                    <TouchableOpacity
                      key={`item-${hit.tableName}-${hit.id}`}
                      style={styles.searchRow}
                      activeOpacity={0.7}
                      onPress={() => openProductHit(hit)}
                    >
                      {hit.image ? (
                        <Image source={{ uri: hit.image }} style={styles.searchThumb} />
                      ) : (
                        <View style={styles.searchThumbFallback}>
                          <Text style={styles.searchThumbGlyph}>🛒</Text>
                        </View>
                      )}
                      <View style={styles.searchRowText}>
                        <Text style={styles.searchRowName} numberOfLines={1}>
                          {hit.name}
                        </Text>
                        <Text style={styles.searchRowMeta} numberOfLines={1}>
                          {hit.tagline}
                        </Text>
                      </View>
                      <Text style={styles.searchRowChevron}>›</Text>
                    </TouchableOpacity>
                  ))}
                </>
              )}

              {/* Nothing matched. The search covers shops and products; the
                  category hits the API also returns are not listed here. */}
              {!searching &&
                !searchResults?.shopRows?.length &&
                !searchResults?.products?.length && (
                  <EmptyState message={`No shops or products match "${trimmedQuery}".`} />
                )}
            </View>
          )}
        </View>
      )}

      {/* Browse artwork, hidden while a search is showing its results. */}
      {!searchActive && (
        <>
          {/* Colored strip is only half the banner height; the banner (next sibling)
              is pulled up over it so it sits 50% inside the strip and 50% below. */}
          <View style={styles.bannerContainer} />
          {/* Promo banners from the backend; tapping one opens products with no
              category selected. Falls back to the bundled EVERYDAY ESSENTIALS
              banner while the API loads or if none exist for this location. */}
          {mainBanners.length > 0 && (
            <View style={styles.bannerFloat}>
              <BannerCarousel
                banners={mainBanners}
                imageStyle={styles.banner}
                onPress={banner => {
                  console.log('[GROCERY] banner shops ---------------->', JSON.stringify({
                    shopId: banner?.shop_id,
                    shopName: banner?.shop_name,
                    shopImage: banner?.shop_image,
                    bannerKeys: banner ? Object.keys(banner) : [],
                    banner,
                  }, null, 2));
                  // A banner tied to a shop opens just that shop, not every shop.
                  const sid = banner && banner.shop_id;
                  if (sid != null && String(sid).trim() !== '' && String(sid) !== '0') {
                    setSelectedCategoryTitle(
                      banner.shop_name || banner.banner_name || banner.category_name || 'Shop',
                    );
                    setSelectedShopIds(String(sid));
                    setSelectedShopCategoryId(GROCERY_CATEGORY_ID);
                    setShowCategoryShops(true);
                    return;
                  }
                  openProducts(null);
                }}
                dotColor={TEAL}
              />
            </View>
          )}
        </>
      )}

      {/* Everyday Essentials products (demo.jpeg) */}
      <GroceryProductsScreen
        visible={showProducts}
        categoryId={GROCERY_CATEGORY_ID}
        locationId={LOCATION_ID}
        onClose={() => setShowProducts(false)}
        cart={cart}
        onAdd={guardedAdd}
        onDec={onDec}
        onRemove={onRemove}
        customer={customer}
        location={location}
        onNavigateToWishlist={onOpenProfileScreen}
      />

      {/* Tapped category -> its shops in that category (shop_list_t) */}
      <CategoryShops
        visible={showCategoryShops}
        title={selectedCategoryTitle}
        shopIds={selectedShopIds}
        categoryId={selectedShopCategoryId}
        locationId={LOCATION_ID}
        onClose={() => setShowCategoryShops(false)}
        cart={cart}
        onAdd={guardedAdd}
        onDec={onDec}
        onRemove={onRemove}
        customer={customer}
        location={location}
        onNavigateToWishlist={onOpenProfileScreen}
      />

      {/* Grocery / Vegetables -> their products directly (all shops, no shop step) */}
      <GroceryItems
        visible={showCategoryItems}
        title={categoryItemsTitle}
        subCategoryId={categoryItemsSubId}
        shopIds={categoryItemsShopIds}
        categoryId={categoryItemsCategoryId}
        locationId={LOCATION_ID}
        onClose={() => setShowCategoryItems(false)}
        cart={cart}
        onAdd={guardedAdd}
        onDec={onDec}
        onRemove={onRemove}
        customer={customer}
        location={location}
        onNavigateToWishlist={onOpenProfileScreen}
      />

      {/* The browse rails. Hidden while a search is active — the results list
          above replaces them, so the page isn't two competing answers. */}
      {searchActive ? null : loading ? (
        // Still fetching. Nothing is shown in place of the live data.
        <LoadingState color={TEAL} style={styles.loader} />
      ) : (
        <>
      {/* Explore Categories — live /getgrocerysubcategories rows only. */}
      <SectionHeader title="Explore All Stores" />
      {subCatError ? (
        <ErrorState message="Could not load categories." onRetry={retryLoad} color={TEAL} />
      ) : getFilteredCategories(categoryItems).length === 0 ? (
        <EmptyState
          message={
            searchQuery.trim()
              ? `No categories match "${searchQuery.trim()}".`
              : 'No categories available for your location yet.'
          }
        />
      ) : (
        // Every store (Water included) in one horizontally scrolling line.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {getFilteredCategories(categoryItems).map(item => (
            <CategoryCard key={item.id} item={item} onPress={() => openCategory(item)} />
          ))}
        </ScrollView>
      )}

      {/* Fast selling Products — live shop catalog, sorted by discount. */}
      <SectionHeader title="Fast selling Products" />
      {productsError ? (
        <ErrorState message="Could not load products." onRetry={retryLoad} color={TEAL} />
      ) : getFilteredProducts(fastSellingItems).length === 0 ? (
        <EmptyState message={productsEmptyMessage} />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productRow}
        >
          {getFilteredProducts(fastSellingItems).map(item => (
            <ProductCard
              key={item.id}
              item={item}
              qty={qtyForProduct(item)}
              onAdd={() => handleAddProduct(item)}
              onDec={() => handleDecProduct(item)}
              onOpen={setDetailProduct}
              wishlistSource={{ table_name: 'z_daily_essentials_item_lst_t', shop_id: '0' }}
            />
          ))}
        </ScrollView>
      )}

      {/* Offer banners (banner_type 3) below Fast selling Products. Rendered only
          when the backend actually has offer banners for this location. */}
      {offerBanners.length > 0 && (
        <BannerCarousel
          banners={offerBanners}
          imageStyle={styles.freshBanner}
          dotColor={TEAL}
        />
      )}

      {/* Top Rated Products — live shop catalog, sorted by price. */}
      <SectionHeader title="Top Rated Products" />
      {productsError ? (
        <ErrorState message="Could not load products." onRetry={retryLoad} color={TEAL} />
      ) : getFilteredProducts(topRatedItems).length === 0 ? (
        <EmptyState message={productsEmptyMessage} />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productRow}
        >
          {getFilteredProducts(topRatedItems).map(item => (
            <ProductCard
              key={item.id}
              item={item}
              qty={qtyForProduct(item)}
              onAdd={() => handleAddProduct(item)}
              onDec={() => handleDecProduct(item)}
              onOpen={setDetailProduct}
              wishlistSource={{ table_name: 'z_daily_essentials_item_lst_t', shop_id: '0' }}
            />
          ))}
        </ScrollView>
      )}

      {/* Recently Watched (2-column grid) — live shop catalog. */}
      <SectionHeader title="Recently Watched" />
      {productsError ? (
        <ErrorState message="Could not load products." onRetry={retryLoad} color={TEAL} />
      ) : getFilteredProducts(recentlyWatchedItems).length === 0 ? (
        <EmptyState message={productsEmptyMessage} />
      ) : (
        <View style={styles.recentGrid}>
          {getFilteredProducts(recentlyWatchedItems).map(item => (
            <ProductCard
              key={item.id}
              item={item}
              qty={qtyForProduct(item)}
              onAdd={() => handleAddProduct(item)}
              onDec={() => handleDecProduct(item)}
              onOpen={setDetailProduct}
              style={styles.recentCard}
              compact
              wishlistSource={{ table_name: 'z_daily_essentials_item_lst_t', shop_id: '0' }}
            />
          ))}
        </View>
      )}
        </>
      )}

      {/* Need Help? card (end of screen) */}
      <ImageBackground
        source={homeBottomCardBg}
        style={styles.helpCard}
        imageStyle={styles.helpCardImage}
        resizeMode="stretch"
      >
        <View style={styles.helpLeft}>
          <Text style={styles.helpIcon}>🎧</Text>
          <View style={styles.helpLeftText}>
            <Text style={styles.helpTitle}>Need Help?</Text>
            <Text style={styles.helpSubtitle}>
              For any queries or support,{'\n'}feel free to contact us.
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.helpRight}
          activeOpacity={0.7}
          onPress={() => {
            // Open a WhatsApp chat with the owner's number (digits only, incl. 91).
            const phone = '919182733886';
            Linking.openURL(`whatsapp://send?phone=${phone}`).catch(() =>
              Linking.openURL(`https://wa.me/${phone}`).catch(() =>
                Alert.alert(
                  'WhatsApp not available',
                  'Please install WhatsApp to chat with us.',
                ),
              ),
            );
          }}
        >
          <Text style={styles.helpPhoneIcon}>📞</Text>
          <View>
            <Text style={styles.helpOwnerLabel}>Owner</Text>
            <Text style={styles.helpOwnerName}>R. Rajesh</Text>
            <Text style={styles.helpPhone}>+ 91 9182733886</Text>
          </View>
        </TouchableOpacity>
      </ImageBackground>

      {/* Variant (quantity) picker — shown for multi-quantity products. Mirrors
          the food-item size picker: choose a size, then add that variant. */}
      {variantProduct && isMultiVariant(variantProduct) && (
        <Modal
          visible
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="slide"
          onRequestClose={() => setVariantProduct(null)}
        >
          <View style={styles.variantOverlay}>
            <View style={[styles.variantSheet, variantSheetPad]}>
              <View style={styles.variantHeader}>
                <Text style={styles.variantTitle} numberOfLines={1}>
                  {variantProduct.name}
                </Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => setVariantProduct(null)}>
                  <Text style={styles.variantClose}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.variantList}>
                {variantProduct.quantities.map(q => {
                  const selected = selectedVariant?.id === q.id;
                  // A size that is inactive in this shop stays visible but
                  // cannot be picked.
                  const sizeAvailable = isVariantAvailable(q);
                  return (
                    <TouchableOpacity
                      key={q.id}
                      style={[
                        styles.variantOption,
                        selected && styles.variantOptionSelected,
                        !sizeAvailable && styles.variantOptionDisabled,
                      ]}
                      activeOpacity={sizeAvailable ? 0.8 : 1}
                      disabled={!sizeAvailable}
                      onPress={() => setSelectedVariant(q)}
                    >
                      <View style={[styles.variantRadio, selected && styles.variantRadioOn]}>
                        {selected && <Text style={styles.variantRadioTick}>✓</Text>}
                      </View>
                      <View style={styles.variantInfo}>
                        <Text style={styles.variantMeasure}>
                          {q.measurement_type}
                          {!sizeAvailable ? ` · ${UNAVAILABLE_LABEL}` : ''}
                        </Text>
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
                style={[styles.variantAddBtn, !selectedVariant && styles.variantAddBtnOff]}
                activeOpacity={0.85}
                disabled={!selectedVariant}
                onPress={() => {
                  addVariant(variantProduct, selectedVariant);
                  setVariantProduct(null);
                  setSelectedVariant(null);
                }}
              >
                <Text style={styles.variantAddText}>Add to Cart</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Product details — opened by tapping a Fast selling / Top Rated /
          Recently Watched card. onAdd/onDec defer to the variant-aware cart
          handlers (multi-quantity products open the picker instead). */}
      <ProductDetails
        visible={!!detailProduct}
        product={detailProduct}
        related={relatedProducts}
        wishlistSource={{ table_name: 'z_daily_essentials_item_lst_t', shop_id: '0' }}
        onClose={() => setDetailProduct(null)}
        onOpen={setDetailProduct}
        cart={cart}
        onAdd={guardedAdd}
        onDec={onDec}
        onAddVariant={addVariant}
        cartEntries={Object.values(cart)}
        cartCount={Object.values(cart).reduce((s, e) => s + e.qty, 0)}
        cartTotal={Object.values(cart).reduce((s, e) => s + (Number(e.item.price) || 0) * e.qty, 0)}
        onCartPress={() => { setDetailProduct(null); onOpenCart && onOpenCart(); }}
      />
      </View>
    </SafeAreaView>
  );
};

export default GroceryScreen;

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

const styles = StyleSheet.create({
  // ---- Unavailable (inactive in this shop) ----
  unavailableTag: {
    fontSize: wp('2.9%'),
    fontWeight: '700',
    color: '#C2410C',
    marginTop: 2,
  },
  addBtnDisabled: {
    backgroundColor: '#E6E8EA',
    borderColor: '#E6E8EA',
  },
  addBtnTextDisabled: {
    color: '#9AA0A6',
  },
  variantOptionDisabled: {
    opacity: 0.45,
  },
  safeContainer: {
    flex: 1,
    backgroundColor : '#ffffffff'
  },
  content: {
    paddingTop: 0,
    backgroundColor: '#FFFFFF',
  },
  loader: {
    paddingVertical: hp('14%'),
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ---- Catalog search results (shops + products) ----
  searchOverlay: {
    backgroundColor: '#FFFFFF',
    minHeight: hp('40%'),
  },
  searchOverlayContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('1.5%'),
    paddingBottom: hp('4%'),
  },
  searchSectionTitle: {
    fontSize: wp('3.6%'),
    fontWeight: '800',
    color: '#6B7A80',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: hp('1.5%'),
    marginBottom: hp('1%'),
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6EEF1',
    paddingVertical: hp('1.2%'),
    paddingHorizontal: wp('3%'),
    marginBottom: hp('1.1%'),
  },
  searchThumb: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: 10,
    backgroundColor: '#F1F5F7',
  },
  searchThumbFallback: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: 10,
    backgroundColor: '#F1F5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchThumbGlyph: {
    fontSize: wp('5%'),
  },
  searchRowText: {
    flex: 1,
    marginLeft: wp('3%'),
  },
  searchRowName: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#15323B',
  },
  searchRowMeta: {
    marginTop: 2,
    fontSize: wp('3.2%'),
    color: '#8A9AA0',
  },
  searchRowChevron: {
    fontSize: wp('5.5%'),
    color: TEAL,
    marginLeft: wp('2%'),
  },

  // ---- Banner (unchanged) ----
  banner: {
    width: wp('95%'),
    height: wp('35%'),
    borderRadius: 16,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: TEAL,
  },
  // Colored strip behind the top half of the banner (half the banner height).
  bannerContainer: {
    backgroundColor: '#8fccdb',
    height: wp('17.5%'),
  },
  // Banner is pulled up by half its height so it straddles the strip's bottom
  // edge: top half over the colored strip, bottom half (and dots) below it.
  bannerFloat: {
    marginTop: wp('-17.5%'),
    marginBottom: wp('5%'),
  },

  // ---- Search Bar ----
  searchBarContainer: {
    paddingHorizontal: wp('2.6%'),
    paddingBottom: hp('2%'),
    paddingTop: hp('0%'),
    backgroundColor: '#8fccdb',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#b9b9b9ff',
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333333',
    paddingVertical: 0,
  },

  // ---- Section header ----
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 18,
    marginBottom: 12,
    // paddingHorizontal: wp('4%'),
  },

  // ---- Section header with divider ----
  sectionHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    marginTop: 18,
    marginBottom: 12,
  },
  sectionDivider: {
    flex: 1,
    height: 1,
    backgroundColor: '#E0E0E0',
    marginLeft: 12,
    marginTop: hp('1%')
  },

  // ---- Explore Categories ----
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    paddingHorizontal: wp('4%'),
    justifyContent: 'space-between',
  },
  categoryRowContainer: {
    flexDirection: 'column',
  },
  categoryPage: {
    width: wp('100%'),
    flexDirection: 'row',
    paddingHorizontal: wp('4%'),
    alignItems: 'flex-start',
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1%'),
  },
  categoryItem: {
    alignItems: 'center',
    width: wp('30%'),
    marginRight: wp('3%'),
    marginBottom: hp('0%'),
  },
  // Every store tile is the same fixed square, whatever its image's own shape.
  categoryCircle: {
    width: wp('30%'),
    height: wp('30%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: wp('3%'),
    overflow: 'hidden',
  },
  categoryImage: {
    width: '100%',
    height: '100%',
    // borderWidth: 1,
    // borderColor: '#d8d8d8ff',
    // borderRadius: wp('3%'),
    // backgroundColor: '#7dc4ffab'
    // borderRadius: wp('17%') / 2,

    borderRadius: wp('2%')
  },
  categoryLabel: {
    fontSize: 12,
    color: '#333333',
    marginTop: 8,
    fontWeight: '500',
    textAlign: 'center',
    width: '100%',
  },

  // ---- Product row / card ----
  productRow: {
    paddingHorizontal: wp('4%'),
    paddingVertical: 2,
  },

  // ---- Recently Watched (2-column grid) ----
  // recentGrid: {
  //   flexDirection: 'row',
  //   flexWrap: 'wrap',
  //   justifyContent: 'space-between',
  //   paddingHorizontal: wp('4%'),
  // },
  // recentCard: {
  //   width: '48%',
  //   marginRight: 0,
  //   marginBottom: 14,
  // },

// ---- Recently Watched (3-column grid) ----
recentGrid: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  paddingHorizontal: wp('3%'),
},

recentCard: {
  width: '31.5%',
  marginRight: 0,
  marginBottom: 12,
},

  // ---- Need Help? card (end of screen) ----
  helpCard: {
    width: wp('92%'),
    aspectRatio: 1572 / 504,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: hp('2%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
  },
  helpCardImage: {
    borderRadius: 16,
  },
  helpLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  helpIcon: {
    fontSize: wp('7%'),
    marginRight: 8,
  },
  helpLeftText: {
    flexShrink: 1,
  },
  helpTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0E7C9D',
  },
  helpSubtitle: {
    fontSize: 10,
    color: '#5A6A6E',
    marginTop: 2,
  },
  helpRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  helpPhoneIcon: {
    fontSize: wp('6%'),
    marginRight: 6,
  },
  helpOwnerLabel: {
    fontSize: 10,
    color: '#5A6A6E',
  },
  helpOwnerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  helpPhone: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0E7C9D',
    marginTop: 1,
  },
  productCard: {
    width: wp('36%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: 8,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  productImage: {
    width: '100%',
    height: wp('25%'),
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  productEmoji: {
    fontSize: wp('14%'),
  },
  productImageInner: {
    width: '100%',
    height: '100%',
  },
  addOnImage: {
    position: 'absolute',
    right: wp('1.5%'),
    bottom: hp('0.6%'),
  },
  ratingBadge: {
    position: 'absolute',
    left: wp('1.5%'),
    bottom: hp('0.6%'),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: wp('2%'),
    paddingHorizontal: wp('1.6%'),
    paddingVertical: hp('0.3%'),
  },
  ratingBadgeTop: {
    bottom: undefined,
    top: 6,
    left: 6,
  },
  ratingText: {
    fontSize: wp('2.9%'),
    fontWeight: '700',
    color: '#2E7D32',
  },
  ratingStar: {
    fontSize: wp('2.7%'),
    color: '#2E7D32',
    marginLeft: wp('0.6%'),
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
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#9E9E9E',
  },
  productName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 8,
  },
  priceBlock: {
    marginTop: 6,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  price: {
    fontSize: 13,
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
    marginTop: 2,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 8,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  addBtnText: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
    color: GREEN,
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
    paddingHorizontal: wp('1.4%'),
    paddingVertical: hp('0.45%'),
  },
  qtySign: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
    color: GREEN,
  },
  qtyValue: {
    minWidth: wp('5%'),
    textAlign: 'center',
    fontSize: wp('3.2%'),
    fontWeight: '700',
    color: GREEN,
  },

  // ---- Fresh groceries banner ----
  freshBanner: {
    width: wp('92%'),
    height: wp('23%'),
    borderRadius: 14,
    alignSelf: 'center',
    marginTop: hp('4%'),
  },

  // ---- Variant (quantity) picker modal ----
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
    marginTop: 6,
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
