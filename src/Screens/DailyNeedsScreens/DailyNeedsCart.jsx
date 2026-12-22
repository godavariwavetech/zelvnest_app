import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StatusBar,
  Modal,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import DNOrderPlaced from './DNOrderPlaced';
import CouponSelectionScreen from './CouponSelectionScreen';
import ProductDetails from './ProductDetails';
import { getItemsList, getShopListFull } from '../../api/catalog';
import { placeOrder, getApplicationCommon } from '../../api/orders';
import { orderErrorAlert } from '../../utils/orderErrors';
import { getAddresses } from '../../api/address';
import { getSubCategories } from '../../api/categories';
import { USER_LAT, USER_LNG, DEFAULT_LOCATION_ID } from '../../api/config';
import HeartButton from '../../components/HeartButton';
import DeliveryInstructionsCard from '../../components/DeliveryInstructionsCard';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState';
import Address from '../ProfileScreens/Address';
import { qtyOf, findCartKey } from '../../utils/groceryCart';
import { hasWaterCartConflict, multiShopNeedsGrocery } from '../../utils/cartKind';
import {
  isItemUnavailable,
  isVariantAvailable,
  UNAVAILABLE_LABEL,
} from '../../utils/availability';
import { useGroceryCart } from '../../context/CartContext';
import { useOrderNav } from '../../context/OrderNavContext';
import { useSelectedAddress } from '../../context/SelectedAddressContext';

// "Add More" suggestions come from this grocery shop's catalog.
const ADD_MORE_SHOP_ID = 79;
const ADD_MORE_ITEMS_TABLE = 'z_daily_essentials_item_lst_t';
// category_id 2 = "daily essentials" (used on the order header / sub-order rows).
const GROCERY_CATEGORY_ID = 2;

const backIcon = require('../../assets/icons/back.png');
const homeIcon = require('../../assets/icons/home.png');
const groceriesIcon = require('../../assets/groceriesImg.png');
const foodIcon = require('../../assets/foodOnboarding.png');
const vegetablesIcon = require('../../assets/categoryImages/vegitables.png');
const meatIcon = require('../../assets/categoryImages/meat.png');
const waterIcon = require('../../assets/categoryImages/water.png');
const chevronDown = require('../../assets/icons/chevronDown.png');
const multiShopIcon = require('../../assets/multiShop.png');

// Cart items are grouped under their sub-category header (mapped from getgrocerysubcategories).
const CATEGORY_ICONS = {
  Food: foodIcon,
  Grocery: groceriesIcon,
  Vegetables: vegetablesIcon,
  Meat: meatIcon,
  Water: waterIcon,
  Snacks: groceriesIcon,
};

// Fallback image for an Add More card whose remote image is empty or broken.
const addMoreFallback = require('../../assets/categoryImages/groceries.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';
const BG = '#F2F3F5';

// Sub-category background colors (cycles through these for variety)
const SUB_CATEGORY_COLORS = [
  '#FFF3E0', // Light orange
  '#E8F5E9', // Light green
  '#ffe9ddff', // Light purple        //food
  '#ffe7e0ff', // Light teal        //meat
  '#FCE4EC', // Light pink
  '#FFF8E1', // Light yellow      //grocery
  '#dbffddff', // Light lime       //vegetables
  '#ECEFF1', // Light blue-gray
];

// const SUB_CATEGORY_COLORS = [
//   '#FFF3E0', // Light orange
//   '#E8F5E9', // Light green
//   '#F3E5F5', // Light purple
//   '#E0F2F1', // Light teal
//   '#FCE4EC', // Light pink
//   '#FFF8E1', // Light yellow
//   '#F1F8E9', // Light lime
//   '#ECEFF1', // Light blue-gray
// ];


// Map a grouped /getitemslist row into the Add More card shape, priced from its
// first quantity variant (full `quantities` kept so ADD can key by variant).
// Use item_name as id to match GroceryHomeScreen behavior
const toAddMoreCard = it => {
  const q = (it.quantities && it.quantities[0]) || {};
  return {
    id: it.item_name, // Use item_name as id for consistency with GroceryHomeScreen
    name: it.item_name,
    sub: it.item_description || it.sub_category_name || '',
    image: it.item_image ? { uri: it.item_image } : null,
    tint: '#EAF5E6',
    rating: 4.2,
    price: Number(q.selling_price) || 0,
    mrp: Number(q.actual_price) || 0,
    off: Number(q.discount_percentage) || 0,
    quantity: q.measurement_type || '',
    quantities: it.quantities || [],
    // Backend identifiers carried through so Place Order can build the order rows.
    item_id: it.item_id,
    item_name: it.item_name, // Include for consistency
    item_image: it.item_image || '',
    item_description: it.item_description || '',
    category_id: it.category_id,
    category_name: it.category_name || '',
    sub_category_id: it.sub_category_id,
    sub_category_name: it.sub_category_name || '',
    shop_id: it.shop_id,
    shop_name: it.shop_name || '',
    shop_image: it.shop_image || '',
    filter_one: it.filter_one || '',
    admin_percentage: it.admin_percentage,
  };
};

// PAYMENT BY options. `value` is sent to the backend as order_lst_t.payment_type.
// For meat category: only COD is available
const PAYMENT_OPTIONS = [
  { value: 'COD', label: 'Cash on Delivery' },
];

// Fallback pack sizes, picked deterministically so each product shows a quantity.
const QUANTITIES = ['250 g', '500 g', '1 Kg', '2 Kg'];
const quantityFor = item => {
  if (item.quantity) return item.quantity;
  const key = String(item.id || item.item_id || item.name || item.item_name || '');
  const seed = key.length ? key.charCodeAt(key.length - 1) : 0;
  return QUANTITIES[seed % QUANTITIES.length];
};

const money = n => {
  const num = Number(n) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const Stepper = ({ qty, onInc, onDec, incDisabled = false }) => (
  <View style={styles.stepper}>
    <TouchableOpacity style={styles.stepBtn} activeOpacity={0.7} onPress={onDec}>
      <Text style={styles.stepSign}>−</Text>
    </TouchableOpacity>
    <Text style={styles.stepQty}>{qty}</Text>
    <TouchableOpacity
      style={[styles.stepBtn, incDisabled && styles.variantOptionDisabled]}
      activeOpacity={0.7}
      disabled={incDisabled}
      onPress={onInc}
    >
      <Text style={styles.stepSign}>+</Text>
    </TouchableOpacity>
  </View>
);

const CartItemRow = ({
  item,
  qty,
  variants = [],
  measurement,
  selectedVariantId,
  unitPrice = 0,
  unitMrp = 0,
  qtyOpen,
  onToggleQty,
  onSelectVariant,
  onInc,
  onDec,
  onRemove,
  unavailable,
}) => {
  const [imgError, setImgError] = useState(false);
  const isUnavailable = unavailable ?? isItemUnavailable(item);
  const offer = item.offer || (item.off ? 'Offer applied' : null);
  const delivery = item.delivery || 'Delivery in 2 days';
  const hasVariants = variants.length > 1;

  // Drop the "(size)" suffix from the name — the size shows in the selector below.
  const displayName =
    item.quantities && item.quantities.length
      ? (item.name || item.item_name || '').replace(/\s*\([^)]*\)\s*$/, '')
      : (item.name || item.item_name || '');

  // Thumbnail falls back to a bundled image when the item's image is empty/broken.
  // Handle both item.image and item.item_image (for food items from API)
  const imageSource = item.image || (item.item_image ? { uri: item.item_image } : null);
  const thumbSource = imageSource && !imgError ? imageSource : addMoreFallback;

  return (
    <View style={[styles.itemRow, qtyOpen && styles.itemRowRaised]}>
      <View style={[styles.itemThumb, { backgroundColor: item.tint || '#F2F2F2' }]}>
        <Image
          source={thumbSource}
          style={styles.itemThumbImg}
          resizeMode="contain"
          onError={() => setImgError(true)}
        />
      </View>

      <View style={styles.itemInfo}>
        {!!offer && (
          <View style={styles.offerBadge}>
            <Text style={styles.offerText}>{offer}</Text>
          </View>
        )}
        <Text style={styles.itemName} numberOfLines={2}>
          {displayName}
        </Text>
        {/* Size selector: a dropdown of the item's real variants when it has more
            than one; otherwise just the single size as plain text (no chevron). */}
        {hasVariants ? (
          <View>
            <TouchableOpacity
              style={styles.qtySelector}
              activeOpacity={0.7}
              onPress={onToggleQty}
            >
              <Text style={styles.qtySelectorText}>{measurement}</Text>
              <Image
                source={chevronDown}
                style={[styles.qtySelectorChevron, qtyOpen && styles.qtySelectorChevronUp]}
                resizeMode="contain"
              />
            </TouchableOpacity>

            {qtyOpen && (
              <View style={styles.qtyDropdown}>
                {variants.map(v => {
                  const active = String(v.id) === String(selectedVariantId);
                  // A cart line cannot be switched to a size that is unavailable.
                  const sizeAvailable = isVariantAvailable(v);
                  return (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.qtyOption, active && styles.qtyOptionActive, !sizeAvailable && styles.variantOptionDisabled]}
                      activeOpacity={0.7}
                      disabled={!sizeAvailable}
                      onPress={() => onSelectVariant && onSelectVariant(v.id)}
                    >
                      <Text
                        style={[styles.qtyOptionText, active && styles.qtyOptionTextActive]}
                      >
                        {v.measurement_type} · ₹{v.selling_price}
                        {!sizeAvailable ? ` · ${UNAVAILABLE_LABEL}` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          !!measurement && (
            <View style={styles.qtyStatic}>
              <Text style={styles.qtySelectorText}>{measurement}</Text>
            </View>
          )
        )}

        <View style={styles.itemPriceRow}>
          <Text style={styles.itemPrice}>{money(unitPrice)}</Text>
          {unitMrp > unitPrice && <Text style={styles.itemMrp}>{money(unitMrp)}</Text>}
        </View>
        {isUnavailable ? (
          <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>
        ) : (
          <Text style={styles.itemDelivery}>{delivery}</Text>
        )}
      </View>

      <View style={styles.itemRight}>
        <TouchableOpacity style={styles.removeBtn} activeOpacity={0.7} onPress={onRemove}>
          <Text style={styles.removeX}>✕</Text>
        </TouchableOpacity>
        {/* An unavailable line can be reduced or removed, not increased. */}
        <Stepper qty={qty} onInc={onInc} onDec={onDec} incDisabled={isUnavailable} />
      </View>
    </View>
  );
};

const RowLink = ({ icon, emoji, title, subtitle, onPress }) => (
  <TouchableOpacity style={styles.linkRow} activeOpacity={0.7} onPress={onPress}>
    <View style={styles.linkIconWrap}>
      {icon ? (
        <Image source={icon} style={styles.linkIcon} resizeMode="contain" />
      ) : (
        <Text style={styles.linkEmoji}>{emoji}</Text>
      )}
    </View>
    <View style={styles.linkTextWrap}>
      <Text style={styles.linkTitle}>{title}</Text>
      {!!subtitle && (
        <Text style={styles.linkSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      )}
    </View>
    <Text style={styles.linkChevron}>›</Text>
  </TouchableOpacity>
);

const AddMoreCard = ({ item, qty = 0, onAdd, onDec, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.image && !imgError ? item.image : addMoreFallback;
  // Inactive in this shop: the card still shows the real product, but it is
  // labelled and cannot be added.
  const unavailable = isItemUnavailable(item);
  return (
  <TouchableOpacity 
    style={styles.addCard}
    activeOpacity={0.75}
    onPress={onPress}
  >
    <View style={[styles.addImage, { backgroundColor: item.tint }]}>
      <Image
        source={source}
        style={styles.addImageInner}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      <HeartButton buttonStyle={styles.addWishlist} iconStyle={styles.addWishlistIcon} />
    </View>
    <View style={styles.addMetaRow}>
      <View style={styles.addRating}>
        <Text style={styles.addRatingStar}>★</Text>
        <Text style={styles.addRatingText}>{item.rating.toFixed(1)}</Text>
      </View>
      {qty > 0 ? (
        <View style={styles.addStepper}>
          <TouchableOpacity
            style={styles.addStepBtn}
            activeOpacity={0.7}
            onPress={(e) => {
              e.stopPropagation();
              onDec && onDec(item);
            }}
          >
            <Text style={styles.addStepSign}>−</Text>
          </TouchableOpacity>
          <Text style={styles.addStepQty}>{qty}</Text>
          <TouchableOpacity
            style={styles.addStepBtn}
            activeOpacity={unavailable ? 1 : 0.7}
            disabled={unavailable}
            onPress={(e) => {
              e.stopPropagation();
              onAdd && onAdd(item);
            }}
          >
            <Text style={[styles.addStepSign, unavailable && styles.addBtnTextDisabled]}>+</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.addBtn, unavailable && styles.addBtnDisabled]}
          activeOpacity={unavailable ? 1 : 0.8}
          disabled={unavailable}
          onPress={(e) => {
            e.stopPropagation();
            onAdd && onAdd(item);
          }}
        >
          <Text style={[styles.addBtnText, unavailable && styles.addBtnTextDisabled]}>ADD</Text>
        </TouchableOpacity>
      )}
    </View>
    {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}
    <Text style={styles.addName} numberOfLines={1}>{item.name || item.item_name || ''}</Text>
    <Text style={styles.addSub} numberOfLines={1}>{item.sub || item.item_description || ''}</Text>
    <View style={styles.addPriceLine}>
      <Text style={styles.addPrice}>₹{item.price || Number(item.selling_price) || 0}</Text>
      <Text style={styles.addMrp}>₹{(item.mrp || Number(item.actual_price) || 0).toLocaleString('en-IN')}</Text>
      <Text style={styles.addOff}>{item.off || item.discount_percentage || 0}%</Text>
    </View>
  </TouchableOpacity>
  );
};

// entries: live cart as [{ item, qty }] (from HomeScreen's grocery cart).
// onInc(item) / onDec(id) / onRemove(id) are the shared cart operations.
const DailyNeedsCart = ({
  visible,
  onClose,
  entries = [],
  onInc,
  onDec,
  onRemove,
  onClear,
  customer,
  location,
  onNavigateToOrders,
  onNavigateToGrocery,
  categoryId = 2,
}) => {
  const insets = useSafeAreaInsets();
  // Keeps the variant sheet's Add to Cart button clear of the system navigation bar
  // (gesture bar / 3-button nav). RN's own SafeAreaView does nothing on Android.
  const variantSheetPad = { paddingBottom: Math.max(insets.bottom, 12) + 16 };
  // Increment an existing cart line by its exact stored key (same shared grocery
  // cart the parent passes via `entries`). Using the key avoids re-deriving it
  // from the item, which could mismatch and create a duplicate line.
  const { increment: incCartKey, clear: clearGroceryCart } = useGroceryCart();
  // Opens My Orders on a given order (App-level), so Track order works from
  // any screen this cart is opened from.
  const { openOrder } = useOrderNav();
  // Numeric id (order_lst_t.id) of the order just placed, for Track order.
  const [placedOrderId, setPlacedOrderId] = useState(null);
  const [cartRefreshing, setCartRefreshing] = useState(false);
  const [cartRefreshKey, setCartRefreshKey] = useState(0);
  const cartRefreshPending = useRef(0);
  const finishCartRefresh = useCallback(() => {
    if (cartRefreshPending.current > 0) {
      cartRefreshPending.current -= 1;
      if (cartRefreshPending.current === 0) setCartRefreshing(false);
    }
  }, []);

  // Maps for both Food (category_id 1) and Daily Essentials (category_id 2)
  // shop_id -> { sub_category_name, sub_category_id, category_id, category_name }
  const [subCategoryShopMap, setSubCategoryShopMap] = useState({});
  
  // Load sub-categories for both categories when cart opens
  useEffect(() => {
    let cancelled = false;
    
    const loadSubCategories = async () => {
      try {
        // Fetch sub-categories for Food (category_id 1)
        const foodList = await getSubCategories(1, DEFAULT_LOCATION_ID);
        // Fetch sub-categories for Daily Essentials (category_id 2)
        const dailyList = await getSubCategories(GROCERY_CATEGORY_ID, DEFAULT_LOCATION_ID);
        
        if (!cancelled) {
          const shopMap = {};
          
          // Process Food category sub-categories
          foodList.forEach(subCat => {
            if (subCat.shop_id) {
              const shopIds = String(subCat.shop_id).split(',').map(s => s.trim());
              shopIds.forEach(shopId => {
                shopMap[shopId] = {
                  sub_category_name: subCat.sub_category_name,
                  sub_category_id: subCat.sub_category_id,
                  category_id: 1,
                  category_name: 'Food',
                };
              });
            }
          });
          
          // Process Daily Essentials category sub-categories
          dailyList.forEach(subCat => {
            if (subCat.shop_id) {
              const shopIds = String(subCat.shop_id).split(',').map(s => s.trim());
              shopIds.forEach(shopId => {
                shopMap[shopId] = {
                  sub_category_name: subCat.sub_category_name,
                  sub_category_id: subCat.sub_category_id,
                  category_id: 2,
                  category_name: 'Daily Essentials',
                };
              });
            }
          });
          
          setSubCategoryShopMap(shopMap);
          console.log('[CART] Sub-category shop mapping (both categories):', shopMap);
        }
      } catch (e) {
        console.log('[CART] getSubCategories error:', e.message);
      }
    };
    
    loadSubCategories();
    return () => {
      cancelled = true;
    };
  }, [visible, cartRefreshKey, finishCartRefresh]);

  // Helper: Get the sub-category and category info for an item based on its shop_id
  const getCategoryInfoForItem = useCallback((item) => {
    const shopId = String(item.shop_id || '');
    if (subCategoryShopMap[shopId]) {
      return subCategoryShopMap[shopId];
    }
    
    // Fallback: try to determine from item's category_id and resolve the main category
    const catId = item.category_id || 2;
    const mainCatName = catId === 1 ? 'Food' : 'Daily Essentials';
    
    // For Daily Essentials items, map sub_category_name to main category
    // (Grocery, Vegetables, Meat, Water, etc. -> their canonical main categories)
    let resolvedCatName = mainCatName;
    const subCatName = (item.sub_category_name || '').toLowerCase().trim();
    
    if (catId === 2) { // Daily Essentials
      if (subCatName.includes('meat') || subCatName.includes('chicken') || subCatName.includes('fish')) {
        resolvedCatName = 'Meat';
      } else if (subCatName.includes('vegetable') || subCatName.includes('fruit')) {
        resolvedCatName = 'Vegetables';
      } else if (subCatName.includes('water')) {
        resolvedCatName = 'Water';
      } else if (subCatName.includes('grocery') || subCatName.includes('atta') || subCatName.includes('rice') || subCatName.includes('dal')) {
        resolvedCatName = 'Grocery';
      }
    }
    
    return {
      sub_category_name: item.sub_category_name || 'Grocery',
      sub_category_id: item.sub_category_id,
      category_id: catId,
      category_name: resolvedCatName,
    };
  }, [subCategoryShopMap]);

  // Helper: Get a consistent background color for each sub-category
  const getSubCategoryBackgroundColor = useCallback((subCatName) => {
    if (!subCatName) return SUB_CATEGORY_COLORS[0];
    // Use hash of sub-category name to get consistent color across renders
    let hash = 0;
    for (let i = 0; i < subCatName.length; i++) {
      hash = ((hash << 5) - hash) + subCatName.charCodeAt(i);
      hash = hash & hash; // Convert to 32bit integer
    }
    const index = Math.abs(hash) % SUB_CATEGORY_COLORS.length;
    return SUB_CATEGORY_COLORS[index];
  }, [cartRefreshKey, finishCartRefresh]);

  // Flips to the "Order Confirmed!" success screen once Place Order is tapped.
  const [orderPlaced, setOrderPlaced] = useState(false);
  // True while the /orderplaced request is in flight (disables the button).
  const [placing, setPlacing] = useState(false);
  // The same lock, effective immediately: `placing` only blocks taps after a
  // re-render. It stays on after a success until the confirmation is closed.
  const placingRef = useRef(false);
  // { cart, id } of the last attempt: the id is reused while the order is the same.
  const orderRequestRef = useRef(null);
  // Payment method for the order. Defaults to COD; the PAYMENT BY dropdown also
  // offers Online. Sent as order_lst_t.payment_type.
  const [paymentType, setPaymentType] = useState('COD');
  const [payMenuOpen, setPayMenuOpen] = useState(false);
  // Saved delivery addresses (customer_delivery_address_t) + which one is chosen.
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  // Full Address screen (pick an existing address or add a new one), opened from
  // the "Change" link in Delivery Details.
  const [addressScreenOpen, setAddressScreenOpen] = useState(false);
  // Free-text note for the delivery partner, sent as
  // order_lst_t.delivery_instructions and shown back on the order details page.
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Collapses/expands each category's item list (keyed by category name).
  // Start with all collapsed (empty dict means we'll fill it as we render)
  const [collapsed, setCollapsed] = useState({});
  const toggleCollapsed = cat =>
    setCollapsed(prev => {
      // Sections default to collapsed, so an unset key is effectively `true`.
      // Toggle off that effective value (not `prev[cat]`, which is undefined on
      // the first tap and would otherwise re-write `true` — needing two taps).
      const current = cat in prev ? prev[cat] : true;
      return { ...prev, [cat]: !current };
    });

  // Helper to check if a key is collapsed. Default is TRUE (collapsed) if not set
  const isCollapsed = key => {
    if (key in collapsed) return collapsed[key];
    return true; // Default to collapsed
  };

  // Per-line chosen variant (cart line id -> variant id). Defaults to the variant
  // the line was added as (matched by measurement) or the first one.
  const [variantById, setVariantById] = useState({});

  // The variant currently shown for a cart line (null for items with no variants).
  const activeVariantOf = item => {
    const qs = item.quantities || [];
    if (!qs.length) return null;
    const selId = variantById[item.id];
    if (selId != null) {
      const found = qs.find(q => String(q.id) === String(selId));
      if (found) return found;
    }
    return qs.find(q => q.measurement_type === item.quantity) || qs[0];
  };
  const unitPriceOf = item => {
    const v = activeVariantOf(item);
    return v ? Number(v.selling_price) || 0 : Number(item.price) || 0;
  };
  const unitMrpOf = item => {
    const v = activeVariantOf(item);
    if (v) return Number(v.actual_price) || Number(v.selling_price) || 0;
    return Number(item.mrp || item.price) || 0;
  };
  const measurementOf = item =>
    (activeVariantOf(item) || {}).measurement_type || item.quantity || quantityFor(item);
  // A cart line is unavailable when the size it will be ordered in (the one its
  // price comes from) is not orderable, or — for products without sizes — the
  // product itself is not.
  const lineUnavailable = item => {
    const v = activeVariantOf(item);
    return v ? !isVariantAvailable(v) : isItemUnavailable(item);
  };

  // The item's real row id in the shop's items table. getitemslist returns it on each
  // variant (quantities[].id); the group object has no `item_id`, so `it.item_id` was
  // always undefined and the order went out with item_id 0. That forced the backend's
  // availability check onto its name+measurement fallback, which rejects any item whose
  // name is not unique in the shop. It is also what dashboard_api joins on
  // (sub_orders_items_t.item_id = z_daily_essentials_item_lst_t.id).
  const rowIdOf = item => {
    const v = activeVariantOf(item);
    if (v && Number(v.id) > 0) return Number(v.id);
    const qs = item.quantities || [];
    if (qs.length === 1 && Number(qs[0].id) > 0) return Number(qs[0].id);
    return Number(item.item_id) || 0;
  };

  // Measurement as the catalogue actually has it. measurementOf() falls back to
  // quantityFor(), which HASHES THE ITEM NAME to pick a placeholder from
  // ['250 g','500 g','1 Kg','2 Kg'] - fine for display, but sending that invented
  // value as measurement_type made the backend look for a row that does not exist.
  const realMeasurementOf = item =>
    (activeVariantOf(item) || {}).measurement_type || item.quantity || '';

  // Which item's quantity dropdown is currently open (only one at a time).
  const [openQtyId, setOpenQtyId] = useState(null);

  // Track image errors for shop headers (keyed by shop key)
  const [shopImageErrors, setShopImageErrors] = useState({});

  // "Add More" products: this grocery shop's catalog (shop_id 79). Falls back to
  // the static suggestions while loading / if the fetch returns nothing.
  // null = still loading, [] = the shop returned nothing, array = live rows.
  const [addMoreItems, setAddMoreItems] = useState(null);
  const [addMoreError, setAddMoreError] = useState(false);
  const [addMoreKey, setAddMoreKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setAddMoreError(false);
    setAddMoreItems(null);
    getItemsList(ADD_MORE_ITEMS_TABLE, ADD_MORE_SHOP_ID)
      .then(list => {
        if (!cancelled) setAddMoreItems(list.map(toAddMoreCard));
      })
      .catch(e => {
        console.log('[CART] add-more items error:', e.message);
        if (!cancelled) {
          setAddMoreItems([]);
          setAddMoreError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [addMoreKey]);
  const addMoreList = addMoreItems || [];

  // Saved delivery addresses for the signed-in customer. Refetched each time the
  // cart opens (and after adding one) so a new address shows up. Keeps the
  // current selection if still present, else auto-selects the first address.
  // Prefer customer_id (from /customerlogin); fall back to id (the key /getprofile
  // and raw customer rows use) so a session enriched from a profile row still
  // resolves an account instead of blocking checkout.
  const customerId = customer?.customer_id ?? customer?.id;
  // App-wide selected delivery address (shared with Home header + Address screen).
  const { selectedAddress: globalAddress, selectAddress: setGlobalAddress } = useSelectedAddress();
  const loadAddresses = useCallback(async () => {
    if (!customerId) { finishCartRefresh(); return; }
    try {
      const list = await getAddresses(customerId);
        setAddresses(list);
        // Prefer the app-wide selected address, then the current local choice,
        // else the first saved address.
        setSelectedAddressId(prev => {
          if (globalAddress?.id && list.some(a => a.id === globalAddress.id)) return globalAddress.id;
          if (prev && list.some(a => a.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
    } catch (e) {
      console.log('[CART] getAddresses error:', e.message);
    } finally {
      finishCartRefresh();
    }
  }, [customerId, globalAddress, finishCartRefresh]);

  useEffect(() => {
    if (visible) loadAddresses();
  }, [visible, loadAddresses, cartRefreshKey]);

  // Keep the cart's choice in step if the app-wide selection changes elsewhere.
  useEffect(() => {
    if (globalAddress?.id && addresses.some(a => a.id === globalAddress.id)) {
      setSelectedAddressId(globalAddress.id);
    }
  }, [globalAddress, addresses]);

  const selectedAddress =
    addresses.find(a => a.id === selectedAddressId) || addresses[0] || null;

  // Variant picker for multi-quantity Add More products.
  const [pickerProduct, setPickerProduct] = useState(null);
  const [pickerVariant, setPickerVariant] = useState(null);

  // Product details modal for viewing full product info from Add More
  const [detailProduct, setDetailProduct] = useState(null);

  // Coupon management. One coupon PER SHOP, held as { [shopId]: coupon }, so a
  // multi-shop cart can carry Shop A's and Shop B's coupons at the same time and
  // each discounts only its own products. A single-shop cart simply has one entry,
  // which keeps the original behaviour intact.
  const [selectedCoupons, setSelectedCoupons] = useState({});
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  // Which shop the coupon sheet was opened for. A per-shop row sets it so the
  // sheet lists only that shop's coupons; the bill's generic "Apply coupons"
  // link leaves it null and keeps showing every shop's.
  const [couponShopFilter, setCouponShopFilter] = useState(null);

  const openCouponsForShop = useCallback(shopId => {
    setCouponShopFilter(shopId == null ? null : Number(shopId));
    setCouponModalOpen(true);
  }, []);

  // clearCoupon(shopId) drops just that shop's coupon and leaves every other shop's
  // in place; clearCoupon() with no argument clears them all.
  const clearCoupon = useCallback(shopId => {
    if (shopId == null) {
      setSelectedCoupons({});
      return;
    }
    setSelectedCoupons(prev => {
      const key = String(shopId);
      if (!(key in prev)) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  // Debug coupon state changes
  useEffect(() => {
    console.log('[CART] Coupon modal state:', couponModalOpen);
  }, [couponModalOpen]);

  const isMultiVariant = p => Array.isArray(p.quantities) && p.quantities.length > 1;

  // Units of an Add More product already in the cart (summed across its variants).
  // Resolved through the shared helper so it matches every other screen's cart.
  const qtyForAddMore = p => qtyOf(entries, p);

  // Add one chosen variant of a multi-quantity product. The context merges the
  // variant's price/size/name and keys the line canonically (`${base}::${id}`),
  // so it merges with the same product added from any other screen.
  const addPickedVariant = (p, q) => onInc && onInc(p, q);

  // ADD tap: multi-quantity -> open the variant picker; otherwise add directly.
  const handleAddMore = p => {
    // Guarded here as well as in CartContext.add so the picker never opens on a
    // product that has nothing orderable left.
    if (isItemUnavailable(p)) return;
    if (isMultiVariant(p)) {
      setPickerProduct(p);
      setPickerVariant(null);
    } else {
      onInc && onInc(p);
    }
  };

  // "-" on an Add More card: removes one unit of the product's first in-cart
  // variant (or its single line). The shared helper resolves the exact key.
  const handleDecAddMore = p => {
    const key = findCartKey(entries, p);
    if (key) onDec && onDec(key);
  };

  // Always reset the success screen when the cart is dismissed, so it reopens on the cart.
  const handleClose = () => {
    if (orderPlaced) placingRef.current = false;
    setOrderPlaced(false);
    onClose && onClose();
  };

  // --- Shop charges (delivery / packing) + minimum order, from /getshoplist ----
  // One shop in the cart -> use that shop's charges. Multiple shops -> use the
  // grocery "Add More" shop (79). Defaults to zero while the request is in-flight.
  const [shopCharges, setShopCharges] = useState({
    deliveryCharge: 0,
    packingCharge: 0,
    minimumOrder: 0,
  });
  // 'loading' | 'ready' | 'failed'. The charges above read 0 until they are loaded,
  // so an order must not go out before that.
  const [shopChargesState, setShopChargesState] = useState('loading');
  const [appChargesState, setAppChargesState] = useState('loading');

  // --- App-wide charges (application_table via /application_common_api) ----------
  // Used for the delivery/handling/extra charges of a MULTI-shop cart, and for the
  // donation amount in both cart types. Zeros until the request resolves.
  const [appCharges, setAppCharges] = useState({
    handlingCharges: 0,
    extraCharge: 0,
    deliveryFixedCharges: 0,
    donationCharges: 0,
  });
  // Donation is opt-in: it stays 0 until the customer ticks the row.
  const [donationSelected, setDonationSelected] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getApplicationCommon()
      .then(cfg => {
        if (cancelled) return;
        setAppCharges(cfg);
        setAppChargesState('ready');
      })
      .catch(e => {
        console.log('[CART] application charges error:', e?.message);
        if (!cancelled) setAppChargesState('failed');
      });
    return () => {
      cancelled = true;
    };
  }, [cartRefreshKey]);

  const cartShopIds = useMemo(
    () => [...new Set(entries.map(e => String(e.item?.shop_id || '')).filter(Boolean))],
    [entries],
  );
  const chargeShopId = cartShopIds.length === 1 ? cartShopIds[0] : String(ADD_MORE_SHOP_ID);
  const chargeCategoryId =
    cartShopIds.length === 1
      ? Number(entries[0]?.item?.category_id) || categoryId || GROCERY_CATEGORY_ID
      : GROCERY_CATEGORY_ID; // shop 79 is a grocery shop

  useEffect(() => {
    if (!chargeShopId) {
      setShopCharges({ deliveryCharge: 0, packingCharge: 0, minimumOrder: 0 });
      return undefined;
    }
    let cancelled = false;
    setShopChargesState('loading');
    getShopListFull({
      shopIds: chargeShopId,
      categoryId: chargeCategoryId,
      locationId: location?.id || location?.location_id || DEFAULT_LOCATION_ID,
    })
      .then(({ shops }) => {
        if (cancelled) return;
        setShopChargesState('ready');
        const shop = shops.find(s => String(s.shop_id) === String(chargeShopId)) || shops[0];
        if (!shop) return;
        setShopCharges({
          deliveryCharge: Number(shop.minimum_del_charge) || 0,
          packingCharge: Number(shop.packing_charges) || 0,
          minimumOrder: Number(shop.minimum_order) || 0,
        });
      })
      .catch(e => {
        console.log('[CART] shop charges error:', e?.message);
        if (!cancelled) setShopChargesState('failed');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chargeShopId, chargeCategoryId, location, cartRefreshKey, finishCartRefresh]);

  const onRefresh = () => {
    if (cartRefreshing) return;
    cartRefreshPending.current = 4;
    setCartRefreshing(true);
    setCartRefreshKey(key => key + 1);
  };

  // Billing, derived live from the cart entries and each line's chosen variant.
  const subtotal = entries.reduce((s, e) => s + unitPriceOf(e.item) * e.qty, 0);
  const grossMrp = entries.reduce((s, e) => s + unitMrpOf(e.item) * e.qty, 0);
  const savings = grossMrp - subtotal;
  const hasItems = entries.length > 0;

  // Empties the whole cart after a confirmation. Not every parent passes onClear,
  // so the shared grocery cart is cleared directly as well (same as after an order).
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [groceryNeededOpen, setGroceryNeededOpen] = useState(false);
  const confirmClearCart = () => setClearConfirmOpen(true);
  const doClearCart = () => {
    setClearConfirmOpen(false);
    clearGroceryCart();
    onClear && onClear();
    // Cart is empty now - return to the home page.
    handleClose();
  };

  // Subtotal per shop, on the same price basis as the cart total above
  // (unitPriceOf honours the selected variant), so coupon eligibility is judged
  // against exactly what the customer sees for that shop.
  // Recomputed every render like `subtotal` above, so any quantity change,
  // addition or removal flows straight through to coupon eligibility.
  const shopSubtotals = entries.reduce((map, e) => {
    const sid = String(e.item?.shop_id || '');
    if (sid) map[sid] = (map[sid] || 0) + unitPriceOf(e.item) * e.qty;
    return map;
  }, {});

  // Eligibility + discount for ONE shop's coupon, judged against that shop's own
  // subtotal. Eligible subtotal RANGE from coupon_code_t:
  //   coupon_upto_price      = minimum eligible shop subtotal
  //   coupon_max_price_limit = maximum eligible shop subtotal (0 = no ceiling)
  // Both bounds inclusive. Mirrors CouponSelectionScreen and the backend.
  const couponLineFor = (shopId, coupon) => {
    const shopSubtotal = Number(shopSubtotals[String(shopId)]) || 0;
    if (!coupon) return null;
    const couponShop = Number(coupon.shop_id) || 0;
    // Shop-specific coupons only apply to their own shop; 0 is the global one,
    // which is still pinned to the single shop it was chosen for.
    if (couponShop !== 0 && couponShop !== Number(shopId)) return null;
    if (shopSubtotal <= 0) return null; // no products left for that shop
    const min = Number(coupon.coupon_upto_price) || 0;
    const max = Number(coupon.coupon_max_price_limit) || 0;
    if (min > 0 && shopSubtotal < min) return null;
    if (max > 0 && shopSubtotal > max) return null;
    // Straight percentage of that ONE shop's subtotal. There is no maximum-discount
    // column in coupon_code_t under this interpretation (both amount columns bound
    // the eligible subtotal), so no cap is invented here - only a floor at the
    // shop's own subtotal, which is what stops one shop's coupon from ever eating
    // into another shop's products.
    const amount = Math.min(
      shopSubtotal,
      Math.round(((shopSubtotal * (Number(coupon.coupon_percentage) || 0)) / 100) * 100) / 100,
    );
    if (amount <= 0) return null;
    return { shopId: Number(shopId), coupon, shopSubtotal, amount };
  };

  // Every currently-qualifying coupon line, one per shop. Recomputed every render
  // like `subtotal`, so a quantity change, addition or removal re-derives each
  // shop's discount independently.
  const couponLines = Object.keys(selectedCoupons)
    .map(sid => couponLineFor(sid, selectedCoupons[sid]))
    .filter(Boolean);

  // Shop label for the per-coupon bill lines, so the customer can see which coupon
  // was applied to which shop.
  const shopNameFor = shopId => {
    const hit = entries.find(e => Number(e.item?.shop_id) === Number(shopId));
    return hit?.item?.shop_name || `Shop ${shopId}`;
  };

  // Combined discount shown in the bill and sent as coupon_amount.
  const couponDiscount = Math.round(
    couponLines.reduce((sum, l) => sum + l.amount, 0) * 100,
  ) / 100;

  // Shop ids whose selected coupon no longer qualifies, so the effect below can
  // drop exactly those and leave the rest applied.
  const staleCouponShopIds = Object.keys(selectedCoupons).filter(
    sid => !couponLineFor(sid, selectedCoupons[sid]),
  );

  // Drop only the coupons that have stopped qualifying — that shop's products were
  // removed, or its subtotal moved outside the eligible range. Every other shop's
  // coupon stays applied.
  const staleKey = staleCouponShopIds.join(',');
  useEffect(() => {
    if (!staleKey) return;
    staleKey.split(',').forEach(sid => {
      console.log('[CART] Coupon no longer eligible for shop', sid, '- clearing that shop only');
      clearCoupon(sid);
    });
  }, [staleKey, clearCoupon]);

  // Two or more distinct shops in the cart -> the per-shop delivery/packing settings
  // stop applying and the app-wide application_table charges take over. Previously a
  // multi-shop cart was billed with shop 79's own charges, which belonged to neither
  // of the shops actually being ordered from.
  const isMultiShop = cartShopIds.length > 1;

  // SINGLE shop: unchanged - delivery + packing still come from the shop's
  // /getshoplist row, and handling/extra do not apply.
  // MULTI shop: delivery_fixed_charges + handling_charges + extra_charge from
  // application_table, each counted ONCE for the whole order (they are scalars read
  // from a single settings row, so 2 shops and 3 shops bill identically).
  const deliveryCharge = !hasItems
    ? 0
    : isMultiShop
    ? appCharges.deliveryFixedCharges
    : shopCharges.deliveryCharge;
  const packingCharge = hasItems && !isMultiShop ? shopCharges.packingCharge : 0;
  const handlingCharge = hasItems && isMultiShop ? appCharges.handlingCharges : 0;
  const extraCharge = hasItems && isMultiShop ? appCharges.extraCharge : 0;
  // Donation applies to both cart types and only when the customer opts in.
  const donationCharge = hasItems && donationSelected ? appCharges.donationCharges : 0;

  // GST is intentionally not applied in this checkout flow. Kept for reference:
  // const gstPercentage = appCharges.gstPercentage;
  // const deliveryChargeGst = round2(deliveryCharge * gstPercentage / 100);
  // const packingChargeGst  = round2(packingCharge  * gstPercentage / 100);

  const minimumOrder = shopCharges.minimumOrder;
  const belowMinimum = hasItems && minimumOrder > 0 && subtotal < minimumOrder;
  const payable = Math.max(0, subtotal - couponDiscount);
  // Charges are added AFTER the discount. validateOrderCoupon on the backend assumes
  // grand_total === (subtotal - clientDiscount + charges) and rebalances it by the
  // coupon delta only, so this order of operations must be preserved.
  const grandTotal =
    payable + deliveryCharge + packingCharge + handlingCharge + extraCharge + donationCharge;

  // Normalize sub-category name to Title Case for consistent grouping
  const normalizeSubCatName = (name) => {
    if (!name) return 'Grocery';
    return String(name)
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  // Group cart entries by main category, then by sub-category.
  // Structure: { categoryId, categoryName, subCategories: [ { subCatName, items } ] }
  const categoryMap = new Map(); // categoryId -> { categoryName, subCategoryMap }

  entries.forEach(e => {
    const catInfo = getCategoryInfoForItem(e.item);
    const { category_id: catId, category_name: catName, sub_category_name: rawSubCatName } = catInfo;
    
    // Normalize the sub-category name to ensure consistent grouping
    const subCatName = normalizeSubCatName(rawSubCatName);

    // Create main category group if not exists
    if (!categoryMap.has(catId)) {
      categoryMap.set(catId, {
        categoryName: catName,
        subCategoryMap: new Map(),
      });
    }

    const mainCat = categoryMap.get(catId);

    // Create sub-category group if not exists
    if (!mainCat.subCategoryMap.has(subCatName)) {
      mainCat.subCategoryMap.set(subCatName, {
        items: [],
        sub: 0,
        gross: 0,
      });
    }

    const subCat = mainCat.subCategoryMap.get(subCatName);
    subCat.items.push(e);
    subCat.sub += unitPriceOf(e.item) * e.qty;
    subCat.gross += unitMrpOf(e.item) * e.qty;
  });

  // Convert to array format for rendering
  const groups = Array.from(categoryMap.entries()).map(([catId, catData]) => {
    const subCategories = Array.from(catData.subCategoryMap.entries()).map(([subCatName, subCatData]) => {
      // Check if this is Grocery or Vegetables sub-category (skip shop grouping for them)
      const isDirectItemsSubCat = (subCatName.toLowerCase() === 'grocery' || subCatName.toLowerCase() === 'vegetables') && catId === 2;
      
      let shopGroups = null;
      
      // If not Grocery/Vegetables, group items by shop
      if (!isDirectItemsSubCat && subCatData.items.length > 0) {
        const shopMap = new Map();
        subCatData.items.forEach(({ item, qty, cartKey }) => {
          const shopId = item.shop_id || 'unknown';
          const shopName = item.shop_name || `Shop ${shopId}`;
          const shopImage = item.shop_image || '';
          const shopKey = `${shopId}-${shopName}`;
          
          console.log('[CART] Grouping item for shop:', { 
            itemName: item.item_name,
            shopId, 
            shopName,
            shopImage,
            itemHasShopName: !!item.shop_name,
            itemHasShopImage: !!item.shop_image,
            allItemKeys: Object.keys(item),
          });
          
          if (!shopMap.has(shopKey)) {
            shopMap.set(shopKey, {
              shop_id: shopId,
              shop_name: shopName,
              shop_image: shopImage,
              items: [],
              sub: 0,
              gross: 0,
            });
          }
          
          const shop = shopMap.get(shopKey);
          // Carry cartKey so the shop-grouped rows can decrement/remove the exact
          // stored line (without it, onDec/onRemove get undefined and do nothing).
          shop.items.push({ item, qty, cartKey });
          shop.sub += unitPriceOf(item) * qty;
          shop.gross += unitMrpOf(item) * qty;
        });
        shopGroups = Array.from(shopMap.values());
      }
      
      return {
        name: subCatName,
        items: subCatData.items,
        sub: subCatData.sub,
        gross: subCatData.gross,
        backgroundColor: getSubCategoryBackgroundColor(subCatName),
        shopGroups, // null for Grocery/Vegetables, array of shops for others
        isGrocery: isDirectItemsSubCat,
      };
    });

    const totalSub = subCategories.reduce((s, sc) => s + sc.sub, 0);
    const totalGross = subCategories.reduce((s, sc) => s + sc.gross, 0);

    return {
      categoryId: catId,
      categoryName: catData.categoryName,
      subCategories,
      totalSub,
      totalGross,
      totalItems: entries.filter(e => getCategoryInfoForItem(e.item).category_id === catId).length,
    };
  });

  // Build the /orderplaced payload from the live cart + customer, send it, then
  // flip to the confirmation screen and clear the cart. The order then shows up
  // in OrdersScreen (getorderlist) because it's a real order_lst_t row.
  const handlePlaceOrder = async () => {
    if (!hasItems || placing || placingRef.current) return;

    if (hasWaterCartConflict(entries)) {
      Alert.alert(
        'Order Water separately',
        'Water cannot be combined with Food & Treats or Daily Needs items. Please place Water as a separate order.',
      );
      return;
    }

    if (multiShopNeedsGrocery(entries)) {
      setGroceryNeededOpen(true);
      return;
    }

    if (!customerId) {
      Alert.alert('Please log in', 'We could not find your account to place this order.');
      return;
    }

    // An order must have a delivery address. Without this check it was placed
    // with delivery_address 'Not specified' (e.g. no saved address yet, or the
    // address list hadn't loaded when Place Order was tapped).
    if (!selectedAddress?.full_address) {
      Alert.alert(
        'Add a delivery address',
        'Please add or select a delivery address before placing your order.',
        [{ text: 'OK', onPress: () => setAddressScreenOpen(true) }],
      );
      return;
    }

    const chargeStates = isMultiShop ? [shopChargesState, appChargesState] : [shopChargesState];
    if (chargeStates.includes('failed')) {
      Alert.alert(
        'Could not load delivery charges',
        'Please check your internet connection and refresh your cart.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Refresh', onPress: onRefresh }],
      );
      return;
    }
    if (chargeStates.includes('loading')) {
      Alert.alert('Just a moment', 'We are still working out your delivery charges. Please try again.');
      return;
    }

    // Charges + minimum order come from the shop resolved above: the single shop
    // in the cart, or shop 79 when items span multiple shops.
    const shopId = Number(chargeShopId) || ADD_MORE_SHOP_ID;

    // Only allow placing the order when the subtotal meets the shop's minimum.
    if (belowMinimum) {
      const remainingAmount = minimumOrder - subtotal;
      Alert.alert(
        'Minimum order not met',
        `Add ${money(remainingAmount)} more to place order (Minimum: ${money(minimumOrder)}).`,
      );
      return;
    }

    // Check before the order is posted: the exact size on each line (or the
    // product, for lines added without a size) must still be orderable and its
    // shop open, as last loaded from the backend. Nothing is auto-removed — the
    // customer is told which lines to drop. The server re-checks every line on
    // /orderplaced, which also catches changes made after the data was loaded.
    const unavailableLines = entries.filter(e => lineUnavailable(e.item));
    if (unavailableLines.length) {
      const names = unavailableLines
        .map(e => e.item?.name || e.item?.item_name || 'an item')
        .join(', ');
      Alert.alert(
        'Some items are unavailable',
        `${names} ${unavailableLines.length === 1 ? 'is' : 'are'} currently unavailable. Please remove ${unavailableLines.length === 1 ? 'it' : 'them'} to place your order.`,
      );
      return;
    }

    const totalUnits = entries.reduce((s, e) => s + e.qty, 0);

    const sub_order_array = entries.map(e => {
      const it = e.item;
      const unit = unitPriceOf(it);
      const unitMrp = unitMrpOf(it);
      return {
        item_name: it.name || it.item_name || '',
        item_image: it.item_image || '',
        // The item row id (the chosen size's quantities[].id), which the server
        // uses to re-check availability. Grouped products carry no top-level
        // item_id, so this used to be sent as 0.
        item_id: rowIdOf(it),
        category_id: it.category_id || GROCERY_CATEGORY_ID,
        sub_category_id: it.sub_category_id || 0,
        category_name: it.category_name || 'daily essentials',
        sub_category_name: it.sub_category_name || '',
        actualitem_price: unitMrp,
        item_price: unit,
        sub_item_count: e.qty,
        item_total_amount: unit * e.qty,
        filter_name: realMeasurementOf(it),
        item_description: it.item_description || '',
        saving_price: Math.max(0, unitMrp - unit) * e.qty,
        // The chosen size's own shop (a product group can mix shops when it
        // was listed with shop_id 0), else the product's.
        shop_id: Number(activeVariantOf(it)?.shop_id) || Number(it.shop_id) || shopId,
        filter_one: it.filter_one || '',
        rack_code: '',
        measurement_type: realMeasurementOf(it),
      };
    });

    const payload = {
      customer_id: customerId,
      customer_name: customer?.customer_name || '',
      customer_mobile_number: customer?.customer_mobile_number || '',
      category_id: GROCERY_CATEGORY_ID,
      admin_percentage: Number(entries[0]?.item?.admin_percentage) || 0,
      item_count: totalUnits,
      total_amount: subtotal,
      actual_total_amount: grossMrp,
      total_saving_amount: savings,
      // Combined discount across every applied coupon. The backend re-validates each
      // coupon against its own shop subtotal and recomputes this itself — the value
      // here is only what the cart displayed, never what the order is charged.
      coupon_amount: couponDiscount,
      coupon_type: 0,
      // Every applied coupon with the shop whose products it may discount. The
      // backend validates each one separately and writes coupon_breakdown.
      coupons: couponLines.map(l => ({ coupon_id: l.coupon.id, shop_id: l.shopId })),
      // Kept for a single-coupon order so nothing downstream that still reads the
      // flat fields changes behaviour; both are 0 when no coupon qualifies.
      coupon_id: couponLines.length === 1 ? couponLines[0].coupon.id : 0,
      coupon_shop_id: couponLines.length === 1 ? couponLines[0].shopId : 0,
      delivery_charges: deliveryCharge,
      grand_total: grandTotal,
      location_id: location?.id || location?.location_id || DEFAULT_LOCATION_ID,
      location_name: location?.location_name || '',
      payment_type: paymentType,
      payment_id: '',
      order_status: 0,
      order_instructions: '',
      delivery_instructions: deliveryInstructions.trim(),
      delivery_address: selectedAddress.full_address,
      order_latitude: String(
        selectedAddress?.customer_latitude || location?.location_latitude || USER_LAT,
      ),
      order_longitude: String(
        selectedAddress?.customer_longitude || location?.location_longitude || USER_LNG,
      ),
      slot_timings: '',
      order_distance: 0,
      // application_table.extra_charge is stored in the existing ext_del_charge column
      // (multi-shop only; 0 for a single-shop cart).
      ext_del_charge: extraCharge,
      shop_id: shopId,
      order_type: 0, // 0 = instant order
      // GST is not applied in this checkout flow: these stay 0 by design.
      // Kept for reference:
      // delivery_charges_gst: deliveryChargeGst,
      // packing_charges_gst: packingChargeGst,
      delivery_charges_gst: 0,
      handling_charges: handlingCharge,
      packing_charges: packingCharge,
      packing_charges_gst: 0,
      donation_charges: donationCharge,
      sub_order_array,
    };

    // A retry of the same order repeats its id, so if the first try did reach the
    // server (e.g. the connection dropped before its answer) no second order is made.
    const cart = JSON.stringify(payload);
    if (orderRequestRef.current?.cart !== cart) {
      orderRequestRef.current = {
        cart,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      };
    }

    let placed = false;
    placingRef.current = true;
    try {
      setPlacing(true);
      const res = await placeOrder({ ...payload, client_request_id: orderRequestRef.current.id });
      placed = true;
      orderRequestRef.current = null;
      setPlacedOrderId(res?.id ?? null);
      setOrderPlaced(true);
      // The note belonged to the order that just went out; the next one starts
      // from a blank box.
      setDeliveryInstructions('');
      // Empty the cart that was just ordered. Not every screen passes onClear,
      // so clear the shared grocery cart directly as well.
      clearGroceryCart();
      onClear && onClear();
    } catch (err) {
      // The cart is left as it is. Rejections say what to change (e.g. which items
      // are unavailable); server and connection problems get their own message.
      console.log('[CART] placeOrder error:', err.code, err.message);
      const { title, message } = orderErrorAlert(err);
      Alert.alert(title, message);
    } finally {
      if (!placed) placingRef.current = false;
      setPlacing(false);
    }
  };

  if (orderPlaced) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        <DNOrderPlaced
          categoryId={categoryId}
          onTrackOrder={() => {
            handleClose();
            // Open My Orders on the order just placed (its details screen).
            if (openOrder) openOrder(placedOrderId);
            else if (onNavigateToOrders) onNavigateToOrders();
          }}
          onContinueShopping={() => {
            handleClose();
            onNavigateToGrocery && onNavigateToGrocery();
          }}
        />
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <TouchableOpacity activeOpacity={0.7} onPress={handleClose}>
          <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cart</Text>
        {hasItems && (
          <TouchableOpacity
            style={styles.clearCartBtn}
            activeOpacity={0.7}
            disabled={placing}
            onPress={confirmClearCart}
          >
            <Text style={styles.clearCartText}>Clear cart</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={cartRefreshing} onRefresh={onRefresh} />}
      >
        {/* Cart items (live), grouped by main category then sub-category */}
        {hasItems ? (
          groups.map(mainGroup => {
            const mainCatKey = `cat-${mainGroup.categoryId}`;
            const mainCatCollapsed = isCollapsed(mainCatKey);

            return (
              <View
                key={mainCatKey}
                style={styles.card}
              >
                {/* Main Category Header */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleCollapsed(mainCatKey)}
                  style={styles.storeHeader}
                >
                  <View style={styles.storeHeaderLeft}>
                    <View style={styles.storeDot}>
                      <Image
                        source={CATEGORY_ICONS[mainGroup.categoryName] || groceriesIcon}
                        style={styles.storeDotIcon}
                        resizeMode="contain"
                      />
                    </View>
                    <View>
                      <Text style={styles.storeName}>{mainGroup.categoryName}</Text>
                      <Text style={styles.storeCount}>
                        {mainGroup.totalItems}{' '}
                        {mainGroup.totalItems === 1 ? 'item' : 'items'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.storePriceWrap}>
                    {mainGroup.totalGross > mainGroup.totalSub && (
                      <Text style={styles.storeMrp}>{money(mainGroup.totalGross)}</Text>
                    )}
                    <Text style={styles.storePrice}>{money(mainGroup.totalSub)}</Text>
                    <Image
                      source={chevronDown}
                      style={[
                        styles.collapseChevron,
                        mainCatCollapsed && styles.collapseChevronUp,
                      ]}
                      resizeMode="contain"
                    />
                  </View>
                </TouchableOpacity>

                {/* Sub-categories within main category */}
                {!mainCatCollapsed &&
                  mainGroup.subCategories.map(subGroup => {
                    const subCatKey = `subcat-${mainGroup.categoryId}-${subGroup.name}`;
                    const subCatCollapsed = isCollapsed(subCatKey);
                    const subGroupHasOpen = subGroup.items.some(e => e.item.id === openQtyId);

                    return (
                      <View key={subCatKey}>
                        {/* Sub-category Header */}
                        <View style={[styles.shopSubGroup, subGroupHasOpen && styles.cardRaised]}>
                          <TouchableOpacity 
                            activeOpacity={0.7}
                            onPress={() => toggleCollapsed(subCatKey)}
                            style={[
                              styles.shopHeader,
                              { backgroundColor: subGroup.backgroundColor }
                            ]}
                          >
                            <View style={styles.shopHeaderLeft}>
                              <View style={styles.subCategoryTitleRow}>
                                <Text style={styles.shopHeaderName}>{subGroup.name}</Text>
                                {!subGroup.isGrocery && subGroup.shopGroups && (
                                  <Text style={styles.shopCountBadge}>
                                    (from {subGroup.shopGroups.length} {subGroup.shopGroups.length === 1 ? 'shop' : 'shops'})
                                  </Text>
                                )}
                              </View>
                              <Text style={styles.shopItemCount}>
                                {subGroup.items.length} {subGroup.items.length === 1 ? 'item' : 'items'}
                              </Text>
                            </View>
                            <Image
                              source={chevronDown}
                              style={[
                                styles.collapseChevron,
                                subCatCollapsed && styles.collapseChevronUp,
                              ]}
                              resizeMode="contain"
                            />
                          </TouchableOpacity>

                          {/* Items: either direct (Grocery) or grouped by shop (others) */}
                          {!subCatCollapsed && subGroup.isGrocery && (
                            /* Grocery: show items directly without shop grouping */
                            subGroup.items.map(({ item, qty, cartKey }) => (
                              <CartItemRow
                                key={cartKey || item.id}
                                item={item}
                                qty={qty}
                                variants={item.quantities || []}
                                measurement={measurementOf(item)}
                                selectedVariantId={(activeVariantOf(item) || {}).id}
                                unavailable={lineUnavailable(item)}
                                unitPrice={unitPriceOf(item)}
                                unitMrp={unitMrpOf(item)}
                                qtyOpen={openQtyId === item.id}
                                onToggleQty={() =>
                                  setOpenQtyId(prev => (prev === item.id ? null : item.id))
                                }
                                onSelectVariant={vid => {
                                  setVariantById(prev => ({ ...prev, [item.id]: vid }));
                                  setOpenQtyId(null);
                                }}
                                onInc={() =>
                                  cartKey
                                    ? incCartKey(cartKey)
                                    : onInc && onInc(item)
                                }
                                onDec={() => {
                                  if (onDec) {
                                    // Use the cartKey - this is the EXACT key used to store this item in the cart
                                    console.log('[CART] Calling onDec with cartKey:', cartKey);
                                    onDec(cartKey);
                                  }
                                }}
                                onRemove={() => {
                                  if (onRemove) {
                                    // Use the cartKey - this is the EXACT key used to store this item in the cart
                                    console.log('[CART] Calling onRemove with cartKey:', cartKey);
                                    onRemove(cartKey);
                                  }
                                }}
                              />
                            ))
                          )}

                          {/* Grocery/Vegetables are rendered without shop sections, so
                              their coupon row sits at the sub-category level instead of
                              under a shop header. One row per distinct shop the items
                              actually came from - normally a single row, which keeps the
                              shop-free layout; the shop name is appended only when the
                              items genuinely span more than one shop, so the customer can
                              still tell the rows apart. Discounting stays per shop, which
                              is what coupon_code_t.shop_id and the backend require. */}
                          {isMultiShop && !subCatCollapsed && subGroup.isGrocery && (() => {
                            const couponShopIds = [
                              ...new Set(
                                subGroup.items
                                  .map(({ item }) => Number(item?.shop_id))
                                  .filter(Boolean),
                              ),
                            ];
                            return couponShopIds.map(sid => {
                              const line = couponLines.find(l => Number(l.shopId) === sid);
                              return (
                                <TouchableOpacity
                                  key={`groc-coupon-${subCatKey}-${sid}`}
                                  style={[
                                    styles.couponRow,
                                    styles.shopCouponRow,
                                    !!line && styles.couponRowSelected,
                                  ]}
                                  activeOpacity={0.7}
                                  onPress={() => openCouponsForShop(sid)}
                                >
                                  <View style={styles.couponLeft}>
                                    <Text style={styles.couponIcon}>🎟️</Text>
                                    <View style={styles.couponInfo}>
                                      <Text style={styles.couponRowLabel}>
                                        {line ? line.coupon.coupon_name : 'Apply coupon'}
                                        {couponShopIds.length > 1 ? ` · ${shopNameFor(sid)}` : ''}
                                      </Text>
                                      {line ? (
                                        <Text style={styles.couponRowDesc}>
                                          {Number(line.coupon.coupon_percentage) || 0}% off — you
                                          save {money(line.amount)}
                                        </Text>
                                      ) : null}
                                    </View>
                                  </View>
                                  <Text style={styles.couponArrow}>›</Text>
                                </TouchableOpacity>
                              );
                            });
                          })()}

                          {/* Non-Grocery: show shop groups */}
                          {!subCatCollapsed && !subGroup.isGrocery && subGroup.shopGroups && (
                            subGroup.shopGroups.map((shop, shopIndex) => {
                              const shopKey = `shop-${subCatKey}-${shop.shop_id}`;
                              const shopCollapsed = isCollapsed(shopKey);
                              const imgError = shopImageErrors[shopKey] || false;

                              return (
                                <View key={shopKey} style={styles.shopItemsContainer}>
                                  {/* Shop Header with Image - Gray Background */}
                                  <TouchableOpacity 
                                    activeOpacity={0.7}
                                    onPress={() => toggleCollapsed(shopKey)}
                                    style={styles.shopHeaderRow}
                                  >
                                    {/* Shop Image - Show multiShop icon if multiple shops, otherwise individual shop image */}
                                    {subGroup.shopGroups && subGroup.shopGroups.length > 1 ? (
                                      <Image
                                        source={multiShopIcon}
                                        style={styles.shopImageThumb}
                                        resizeMode="contain"
                                      />
                                    ) : shop.shop_image && !imgError ? (
                                      <Image
                                        source={{ uri: shop.shop_image }}
                                        style={styles.shopImageThumb}
                                        resizeMode="cover"
                                        onError={() => setShopImageErrors(prev => ({ ...prev, [shopKey]: true }))}
                                      />
                                    ) : (
                                      <View style={[styles.shopImageThumb, { backgroundColor: '#E8E8E8' }]}>
                                        <Text style={styles.shopImagePlaceholder}>🏪</Text>
                                      </View>
                                    )}

                                    {/* Shop Info */}
                                    <View style={styles.shopInfoSection}>
                                      <Text style={styles.shopHeaderName}>{shop.shop_name}</Text>
                                      <Text style={styles.shopItemCount}>
                                        {shop.items.length} {shop.items.length === 1 ? 'item' : 'items'}
                                      </Text>
                                    </View>

                                    {/* Collapse Arrow */}
                                    <Image
                                      source={chevronDown}
                                      style={[
                                        styles.collapseChevron,
                                        shopCollapsed && styles.collapseChevronUp,
                                      ]}
                                      resizeMode="contain"
                                    />
                                  </TouchableOpacity>

                                  {/* Items in this shop - White Background */}
                                  {!shopCollapsed &&
                                    shop.items.map(({ item, qty, cartKey }, itemIndex) => (
                                      <View key={cartKey || item.id}>
                                        {/* Horizontal separator line */}
                                        {itemIndex > 0 && <View style={styles.itemSeparator} />}

                                        <View style={styles.shopItemRow}>
                                          <CartItemRow
                                            item={item}
                                            qty={qty}
                                            variants={item.quantities || []}
                                            measurement={measurementOf(item)}
                                            selectedVariantId={(activeVariantOf(item) || {}).id}
                                            unavailable={lineUnavailable(item)}
                                            unitPrice={unitPriceOf(item)}
                                            unitMrp={unitMrpOf(item)}
                                            qtyOpen={openQtyId === item.id}
                                            onToggleQty={() =>
                                              setOpenQtyId(prev => (prev === item.id ? null : item.id))
                                            }
                                            onSelectVariant={vid => {
                                              setVariantById(prev => ({ ...prev, [item.id]: vid }));
                                              setOpenQtyId(null);
                                            }}
                                            onInc={() =>
                                  cartKey
                                    ? incCartKey(cartKey)
                                    : onInc && onInc(item)
                                }
                                            onDec={() => {
                                              if (onDec) {
                                                // Use the cartKey - this is the EXACT key used to store this item in the cart
                                                console.log('[CART] Calling onDec with cartKey:', cartKey);
                                                onDec(cartKey);
                                              }
                                            }}
                                            onRemove={() => {
                                              if (onRemove) {
                                                // Use the cartKey - this is the EXACT key used to store this item in the cart
                                                console.log('[CART] Calling onRemove with cartKey:', cartKey);
                                                onRemove(cartKey);
                                              }
                                            }}
                                          />
                                        </View>
                                      </View>
                                    ))}

                                  {/* Per-shop coupon entry. Coupons are scoped to
                                      one shop (coupon_code_t.shop_id, and the
                                      backend re-validates against coupon_shop_id),
                                      so the row belongs with that shop's items.
                                      order_lst_t holds a single coupon_id, so only
                                      one shop's coupon can be active at a time —
                                      the row says so rather than silently swapping. */}
                                  {isMultiShop && !shopCollapsed && (() => {
                                    const shopLine = couponLines.find(
                                      l => Number(l.shopId) === Number(shop.shop_id),
                                    );
                                    const isCouponShop = !!shopLine;
                                    return (
                                      <TouchableOpacity
                                        style={[
                                          styles.couponRow,
                                          styles.shopCouponRow,
                                          isCouponShop && styles.couponRowSelected,
                                        ]}
                                        activeOpacity={0.7}
                                        onPress={() => openCouponsForShop(shop.shop_id)}
                                      >
                                        <View style={styles.couponLeft}>
                                          <Text style={styles.couponIcon}>🎟️</Text>
                                          <View style={styles.couponInfo}>
                                            <Text style={styles.couponRowLabel}>
                                              {isCouponShop
                                                ? shopLine.coupon.coupon_name
                                                : 'Apply coupon'}
                                            </Text>
                                            {isCouponShop ? (
                                              <Text style={styles.couponRowDesc}>
                                                {Number(shopLine.coupon.coupon_percentage) || 0}% off
                                                this shop — you save {money(shopLine.amount)}
                                              </Text>
                                            ) : null}
                                          </View>
                                        </View>
                                        <Text style={styles.couponArrow}>›</Text>
                                      </TouchableOpacity>
                                    );
                                  })()}
                                </View>
                              );
                            })
                          )}
                        </View>
                      </View>
                    );
                  })}
              </View>
            );
            
          })) : (
  <View style={styles.emptyWrap}>
    <Text style={styles.emptyText}>Your cart is empty</Text>
  </View>
)}
        {/* Delivery details — from the customer's saved addresses. "Change" opens
            the full Address screen to pick another address or add a new one. */}
        <View style={styles.card}>
          <View style={styles.deliveryHeader}>
            <Text style={styles.sectionTitle}>Delivery Details</Text>
            <TouchableOpacity activeOpacity={0.7} onPress={() => setAddressScreenOpen(true)}>
              <Text style={styles.changeLink}>Change</Text>
            </TouchableOpacity>
          </View>

          {selectedAddress ? (
            <>
              <RowLink
                icon={homeIcon}
                title={selectedAddress.address_type || 'Address'}
                subtitle={selectedAddress.full_address}
                onPress={() => setAddressScreenOpen(true)}
              />
              <View style={styles.rowDivider} />
              <RowLink
                emoji="📞"
                title={selectedAddress.customer_name || customer?.customer_name || 'Receiver'}
                subtitle={
                  selectedAddress.customer_mobile_number || customer?.customer_mobile_number || ''
                }
                // Same destination as the address row above it: the receiver's
                // name and number belong to the chosen address, so tapping
                // either row opens the Address screen to change it.
                onPress={() => setAddressScreenOpen(true)}
              />
            </>
          ) : (
            <View style={styles.noAddressWrap}>
              <Text style={styles.noAddressText}>No delivery address added yet.</Text>
              <TouchableOpacity
                style={styles.addAddressBtn}
                activeOpacity={0.85}
                onPress={() => setAddressScreenOpen(true)}
              >
                <Text style={styles.addAddressBtnText}>＋ Add Address</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Delivery instructions — optional note for the delivery partner,
            stored on the order as delivery_instructions. */}
        {hasItems && (
          <DeliveryInstructionsCard
            value={deliveryInstructions}
            onChange={setDeliveryInstructions}
            color={TEAL}
          />
        )}

        {/* Apply coupons — SINGLE-shop carts only, unchanged for them.
            In a multi-shop cart it is ambiguous (a coupon applies to one shop,
            and this sheet is not scoped to any), so the per-shop rows in each
            shop section are the only entry point. Those rows, including the
            Grocery / Vegetables ones, are untouched. */}
        {!isMultiShop && (
          <View style={[styles.card, { paddingVertical: hp('0.4%') }]}>
            <RowLink
              emoji="🎟️"
              title="Apply coupons"
              onPress={() => {
                console.log('[CART] RowLink opened coupon modal (all shops)');
                // No shop filter here: this entry point still lists every shop's coupons.
                openCouponsForShop(null);
              }}
            />
          </View>
        )}

        {/* Add more */}
        <Text style={styles.addMoreTitle}>Add More</Text>
        {addMoreItems === null ? (
          <LoadingState color={TEAL} />
        ) : addMoreError ? (
          <ErrorState
            message="Could not load suggestions."
            onRetry={() => setAddMoreKey(k => k + 1)}
            color={TEAL}
          />
        ) : addMoreList.length === 0 ? (
          <EmptyState message="No suggestions available right now." />
        ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.addMoreRail}
        >
          {addMoreList.map(item => (
            <AddMoreCard
              key={item.id}
              item={item}
              qty={qtyForAddMore(item)}
              onAdd={handleAddMore}
              onDec={handleDecAddMore}
              onPress={() => setDetailProduct(item)}
            />
          ))}
        </ScrollView>
        )}

        {/* Billing */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Billing</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Total</Text>
            <Text style={styles.billValue}>{money(subtotal)}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Savings</Text>
            <Text style={styles.billSaving}>- {money(savings)}</Text>
          </View>

          {/* Coupon Section */}
          {/* <TouchableOpacity
            style={[styles.couponRow, selectedCoupon && styles.couponRowSelected]}
            activeOpacity={0.7}
            onPress={() => {
              console.log('[CART] Opening coupon modal');
              setCouponModalOpen(true);
            }}
            disabled={false}
          >
            <View style={styles.couponLeft}>
              <Text style={styles.couponIcon}>🎟️</Text>
              <View style={styles.couponInfo}>
                <Text style={styles.couponRowLabel}>
                  {selectedCoupon ? selectedCoupon.coupon_name : 'Apply Coupon'}
                </Text>
                {selectedCoupon && (
                  <Text style={styles.couponRowDesc}>
                    Save {Number(selectedCoupon.coupon_percentage) || 0}% up to ₹{(Number(selectedCoupon.coupon_upto_price) || 0).toFixed(2)}
                  </Text>
                )}
              </View>
            </View>
            <Text style={styles.couponArrow}>›</Text>
          </TouchableOpacity> */}

          {/* Label + COMBINED discount, on its own two-column row so the amount
              always sits flush right however many coupons are applied. */}
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Coupon Discount</Text>
            <Text style={styles.billSaving}>- {money(couponDiscount)}</Text>
          </View>

          {/* One block per applied coupon, BELOW the row above rather than nested
              inside its left cell. The old layout put these in an unconstrained
              View inside a space-between row, so a long name plus Remove pushed
              straight past the card's right edge and shoved the total out with
              it. Here each coupon owns a full-width row: details flex on the
              left (the name wraps), amount and Remove stack on the right at
              their natural width. */}
          {couponLines.length > 0 && (
            <View style={styles.couponAppliedList}>
              {couponLines.map(line => (
                <View key={line.shopId} style={styles.couponAppliedRow}>
                  <View style={styles.couponAppliedInfo}>
                    <Text style={styles.couponAppliedName} numberOfLines={2}>
                      {line.coupon.coupon_name}
                    </Text>
                    <Text style={styles.couponAppliedMeta} numberOfLines={2}>
                      {shopNameFor(line.shopId)} · {Number(line.coupon.coupon_percentage) || 0}% of{' '}
                      {money(line.shopSubtotal)}
                    </Text>
                  </View>
                  <View style={styles.couponAppliedRight}>
                    <Text style={styles.couponAppliedAmount}>- {money(line.amount)}</Text>
                    {/* Drops only this shop's coupon; every other shop keeps its own. */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => clearCoupon(line.shopId)}
                      hitSlop={8}
                    >
                      <Text style={styles.couponRemoveText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
          <View style={styles.billRow}>
            <View>
              <Text style={styles.billLabel}>Delivery Charge</Text>
              {/* GST is not applied in this checkout flow - label kept for reference.
              <Text style={styles.billSubLabel}>(GST Included)</Text> */}
            </View>
            <Text style={styles.billValue}>{money(deliveryCharge)}</Text>
          </View>
          {/* Packing applies to single-shop carts only. */}
          {!isMultiShop && (
            <View style={styles.billRow}>
              <Text style={styles.billLabel}>Packing Charges</Text>
              <Text style={styles.billValue}>{money(packingCharge)}</Text>
            </View>
          )}
          {/* Handling + Extra come from application_table and apply to multi-shop
              carts only, once for the whole order. */}
          {isMultiShop && (
            <>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Handling Charges</Text>
                <Text style={styles.billValue}>{money(handlingCharge)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Extra Charges</Text>
                <Text style={styles.billValue}>{money(extraCharge)}</Text>
              </View>
            </>
          )}

          {/* Donation - opt-in, both cart types. Nothing is added until this is on. */}
          {appCharges.donationCharges > 0 && (
            <TouchableOpacity
              style={styles.billRow}
              activeOpacity={0.7}
              onPress={() => setDonationSelected(v => !v)}
            >
              <View style={styles.donationLabelWrap}>
                <View
                  style={[styles.donationBox, donationSelected && styles.donationBoxActive]}
                >
                  {donationSelected && <Text style={styles.donationTick}>✓</Text>}
                </View>
                <View>
                  <Text style={styles.billLabel}>Donation</Text>
                  <Text style={styles.billSubLabel}>
                    {donationSelected
                      ? 'Thank you for contributing'
                      : `Add ${money(appCharges.donationCharges)} to support the cause`}
                  </Text>
                </View>
              </View>
              <Text style={styles.billValue}>{money(donationCharge)}</Text>
            </TouchableOpacity>
          )}

          <View style={styles.billDivider} />

          <View style={styles.billRow}>
            <Text style={styles.billTotalLabel}>TOTAL</Text>
            <Text style={styles.billTotalValue}>{money(grandTotal)}</Text>
          </View>

          {belowMinimum && (
            <Text style={styles.minOrderNote}>
              Minimum order is {money(minimumOrder)}. Add {money(minimumOrder - subtotal)} more
              to place your order.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.payByWrap}>
          {/* Dropdown opens upward (bottom bar is pinned to the screen bottom). */}
          {payMenuOpen && (
            <View style={styles.payMenu}>
              {PAYMENT_OPTIONS.map(opt => {
                const selected = paymentType === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={styles.payMenuItem}
                    activeOpacity={0.7}
                    onPress={() => {
                      setPaymentType(opt.value);
                      setPayMenuOpen(false);
                    }}
                  >
                    <Text style={[styles.payMenuText, selected && styles.payMenuTextActive]}>
                      {opt.label}
                    </Text>
                    {selected && <Text style={styles.payMenuTick}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          <TouchableOpacity
            style={styles.payBy}
            activeOpacity={0.7}
            onPress={() => setPayMenuOpen(o => !o)}
          >
            <Text style={styles.payByLabel}>PAYMENT BY</Text>
            <View style={styles.payByValueRow}>
              <Text style={styles.payByValue}>{paymentType}</Text>
              <Image
                source={chevronDown}
                style={[styles.payByChevron, payMenuOpen && styles.payByChevronOpen]}
                resizeMode="contain"
              />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.placeOrderBtn, belowMinimum && styles.placeOrderBtnDisabled]}
          activeOpacity={0.9}
          disabled={!hasItems || placing || belowMinimum}
          onPress={handlePlaceOrder}
        >
          {/* <View>
            <Text style={styles.placeOrderTotal}>{money(payable)}</Text>
            <Text style={styles.placeOrderTotal}>total</Text>
          </View> */}
          <Text style={styles.placeOrderText}>
            {placing
              ? 'Placing…'
              : belowMinimum
              ? `Min order ${money(minimumOrder)}`
              : 'Place Order'}
          </Text>
        </TouchableOpacity>
        </View>

      <Modal
        visible={groceryNeededOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setGroceryNeededOpen(false)}
      >
        <View style={styles.clearModalBackdrop}>
          <View style={styles.clearModalCard}>
            <Text style={styles.clearModalTitle}>Add Grocery or Vegetables</Text>
            <Text style={styles.clearModalMsg}>
              To order from multiple shops, your cart needs at least one Grocery or
              Vegetables item. Add one, or order from a single shop.
            </Text>
            <View style={styles.clearModalRow}>
              <TouchableOpacity
                style={[styles.clearModalBtn, styles.clearModalConfirm]}
                onPress={() => setGroceryNeededOpen(false)}
              >
                <Text style={styles.clearModalConfirmText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={clearConfirmOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setClearConfirmOpen(false)}
      >
        <View style={styles.clearModalBackdrop}>
          <View style={styles.clearModalCard}>
            <Text style={styles.clearModalTitle}>Clear cart?</Text>
            <Text style={styles.clearModalMsg}>
              All items will be removed from your cart.
            </Text>
            <View style={styles.clearModalRow}>
              <TouchableOpacity
                style={[styles.clearModalBtn, styles.clearModalCancel]}
                onPress={() => setClearConfirmOpen(false)}
              >
                <Text style={styles.clearModalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.clearModalBtn, styles.clearModalConfirm]}
                onPress={doClearCart}
              >
                <Text style={styles.clearModalConfirmText}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full Address screen — pick an existing address or add a new one via its
          "Use this address" cards. Opened from the "Change" link above. */}
      <Modal
        visible={addressScreenOpen}
        animationType="slide"
        onRequestClose={() => setAddressScreenOpen(false)}
        statusBarTranslucent
      >
        <Address
          customer={customer}
          location={location}
          address={selectedAddress}
          onBack={() => {
            setAddressScreenOpen(false);
            loadAddresses();
          }}
          onSelectAddress={addr => {
            setSelectedAddressId(addr.id);
            setGlobalAddress && setGlobalAddress(addr);
            // Make sure the chosen address resolves locally even if it was just added.
            setAddresses(prev =>
              prev.some(a => a.id === addr.id) ? prev : [...prev, addr],
            );
            setAddressScreenOpen(false);
          }}
        />
      </Modal>

      {/* Variant (quantity) picker for multi-quantity Add More products. */}
      {pickerProduct && isMultiVariant(pickerProduct) && (
        <Modal
          visible
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="slide"
          onRequestClose={() => setPickerProduct(null)}
        >
          <View style={styles.variantOverlay}>
            <View style={styles.variantSheet}>
              <SafeAreaView style={styles.variantSheetInner}>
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
                        onPress={() => setPickerVariant(q)}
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
                  style={[styles.variantAddBtn, !pickerVariant && styles.variantAddBtnOff]}
                  activeOpacity={0.85}
                  disabled={!pickerVariant}
                  onPress={() => {
                    addPickedVariant(pickerProduct, pickerVariant);
                    setPickerProduct(null);
                    setPickerVariant(null);
                  }}
                >
                  <Text style={styles.variantAddText}>Add to Cart</Text>
                </TouchableOpacity>
              </SafeAreaView>
            </View>
          </View>
        </Modal>
      )}

      {/* Coupon Selection Screen - Outside main Modal to prevent modal stacking */}
      <CouponSelectionScreen
        visible={couponModalOpen}
        onClose={() => {
          setCouponModalOpen(false);
          setCouponShopFilter(null);
        }}
        filterShopId={couponShopFilter}
        onSelectCoupon={(coupon, shopId) => {
          // Sets (or replaces) the coupon for THIS shop only. Other shops' coupons
          // are untouched, so coupons from several shops can be applied together.
          // Keying by shop id is also what prevents the same shop being discounted
          // twice from the generic "Apply coupons" sheet.
          if (shopId == null) return;
          const key = String(Number(shopId));
          setSelectedCoupons(prev => {
            // A coupon may only be used once per order. A global coupon (shop_id 0)
            // is selectable under any shop, so drop it from whichever shop was
            // holding it before pinning it to this one - the backend rejects the
            // same coupon twice, and this keeps the cart from ever sending that.
            const next = {};
            Object.keys(prev).forEach(k => {
              if (k !== key && Number(prev[k]?.id) !== Number(coupon?.id)) next[k] = prev[k];
            });
            next[key] = coupon;
            return next;
          });
        }}
        locationId={location?.id || location?.location_id || DEFAULT_LOCATION_ID}
        shopId={Number(entries[0]?.item?.shop_id) || ADD_MORE_SHOP_ID}
        categoryId={GROCERY_CATEGORY_ID}
        subtotal={subtotal}
        entries={entries}
        shopSubtotals={shopSubtotals}
      />

      {/* Product details modal for Add More items */}
      <ProductDetails
        visible={!!detailProduct}
        onClose={() => setDetailProduct(null)}
        onOpen={setDetailProduct}
        product={detailProduct}
        wishlistSource={{ table_name: 'z_daily_essentials_item_lst_t', shop_id: detailProduct?.shop_id || '0' }}
        onAdd={handleAddMore}
        onDec={onDec}
        onAddVariant={addPickedVariant}
        cart={Object.fromEntries(entries.map(e => [e.cartKey, e]))}
        cartEntries={entries}
        cartCount={entries.reduce((s, e) => s + (e.qty || e.quantity_count || 1), 0)}
        cartTotal={entries.reduce((s, e) => s + (Number(e.item.price) || 0) * (e.qty || e.quantity_count || 1), 0)}
        onCartPress={() => setDetailProduct(null)}
      />
      </View>
    </Modal>
  );
};

export default DailyNeedsCart;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },

  // ---- Unavailable (inactive in this shop) ----
  unavailableTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C2410C',
    marginTop: 3,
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

  // ---- Header ----
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('4%'),
    paddingBottom: 12,
  },
  backArrow: {
    height: wp('4.5%'),
    width: wp('4.5%'),
    tintColor: '#1A1A1A',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginLeft: 16,
    flex: 1,
  },
  clearCartBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  clearCartText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D32F2F',
  },
  clearModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  clearModalCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  clearModalTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A' },
  clearModalMsg: { fontSize: 14, color: '#555', marginTop: 8 },
  clearModalRow: { flexDirection: 'row', marginTop: 20, gap: 12 },
  clearModalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  clearModalCancel: { backgroundColor: '#F0F0F0' },
  clearModalConfirm: { backgroundColor: '#D32F2F' },
  clearModalCancelText: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  clearModalConfirmText: { fontSize: 15, fontWeight: '600', color: '#fff' },

  // ---- Scroll ----
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp('3.5%'),
    paddingTop: 10,
    paddingBottom: hp('14%'),
  },

  // ---- Empty state ----
  emptyWrap: {
    paddingVertical: hp('8%'),
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#9A9A9A',
  },

  // ---- Card ----
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('3.5%'),
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  // While a quantity dropdown is open, lift the items card above the cards
  // below it so the dropdown overlaps them and stays fully visible.
  cardRaised: {
    zIndex: 100,
    elevation: 8,
  },

  // ---- Store header ----
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
  },
  storeHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storeDot: {
    width: wp('12%'),
    height: wp('12%'),
    // borderRadius: wp('9%') / 2,
    // backgroundColor: '#E8F4F8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  storeDotIcon: {
    width: wp('12%'),
    height: wp('12%'),
    // tintColor: TEAL,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  storeCount: {
    fontSize: 12,
    color: '#9A9A9A',
    marginTop: 1,
  },
  storePriceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storeMrp: {
    fontSize: 13,
    color: '#B0B0B0',
    textDecorationLine: 'line-through',
    marginRight: 6,
  },
  storePrice: {
    fontSize: 16,
    fontWeight: '700',
    color: GREEN,
  },
  collapseBtn: {
    padding: 4,
    marginLeft: 8,
  },
  collapseChevron: {
    width: wp('3.5%'),
    height: wp('3.5%'),
    tintColor: '#555555',
  },
  collapseChevronUp: {
    transform: [{ rotate: '180deg' }],
  },

  // ---- Shop sub-group (for Food category) ----
  shopSubGroup: {
    borderTopWidth: 1,
    borderTopColor: '#F2F2F2',
    paddingTop: 8,
    marginTop: 8,
  },
  shopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: wp('2%'),
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    marginBottom: 8,
  },
  shopHeaderLeft: {
    flex: 1,
  },
  shopHeaderName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 2,
  },
  shopCountBadge: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666666',
    marginLeft: 8,
  },
  subCategoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  shopItemCount: {
    fontSize: 11,
    color: '#9A9A9A',
    marginTop: 2,
  },

  // ---- Shop Header with Image (New) ----
  shopHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: wp('2%'),
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
    marginBottom: 10,
  },
  shopImageThumb: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F0F0F0',
  },
  shopImagePlaceholder: {
    fontSize: 24,
  },
  shopInfoSection: {
    flex: 1,
    marginLeft: 12,
  },

  // ---- Shop Items Container (New combined style) ----
  shopItemsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  shopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: wp('3%'),
    backgroundColor: '#F5F5F5',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  shopItemRow: {
    paddingHorizontal: 0,
    backgroundColor: '#FFFFFF',
  },
  itemSeparator: {
    height: 1,
    backgroundColor: '#F0F0F0',
  },

  // ---- Cart item row ----
  itemRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F6F6F6',
  },
  itemRowRaised: {
    zIndex: 10,
  },
  itemThumb: {
    width: wp('16%'),
    height: wp('16%'),
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemThumbImg: {
    width: '80%',
    height: '80%',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2A2A2A',
    lineHeight: 17,
  },
  offerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0583B',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 4,
    marginBottom: hp('0.4%'),
  },
  offerText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FDEDE8',
  },
  qtySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
  },
  qtySelectorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444444',
  },
  qtySelectorChevron: {
    width: wp('3%'),
    height: wp('3%'),
    marginLeft: 6,
    tintColor: '#888888',
  },
  // Single-variant size chip (no chevron, not tappable).
  qtyStatic: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
  },
  qtySelectorChevronUp: {
    transform: [{ rotate: '180deg' }],
  },
  qtyDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: 4,
    minWidth: wp('22%'),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingVertical: 4,
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 6,
  },
  qtyOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  qtyOptionActive: {
    backgroundColor: '#E8F4F8',
  },
  qtyOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444444',
  },
  qtyOptionTextActive: {
    color: TEAL,
    fontWeight: '700',
  },
  itemPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  itemMrp: {
    fontSize: 12,
    color: '#B0B0B0',
    textDecorationLine: 'line-through',
    marginLeft: 6,
  },
  itemDelivery: {
    fontSize: 10,
    color: '#A0A0A0',
    marginTop: 4,
  },
  itemRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: 6,
  },
  removeBtn: {
    padding: 4,
  },
  removeX: {
    fontSize: 13,
    color: '#B5B5B5',
    fontWeight: '600',
  },

  // ---- Stepper ----
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TEAL,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  stepSign: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stepQty: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ---- Link rows (delivery / coupons) ----
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 6,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  linkIconWrap: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: 8,
    backgroundColor: '#F4F6F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  linkIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: TEAL,
  },
  linkEmoji: {
    fontSize: wp('4.5%'),
  },
  linkTextWrap: {
    flex: 1,
  },
  linkTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2A2A2A',
  },
  linkSubtitle: {
    fontSize: 11,
    color: '#9A9A9A',
    marginTop: 2,
  },
  linkChevron: {
    fontSize: 22,
    color: '#BBBBBB',
    marginLeft: 8,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F2F2F2',
  },

  // ---- Delivery details ----
  deliveryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  changeLink: {
    fontSize: 13,
    fontWeight: '700',
    color: TEAL,
    marginBottom: 6,
  },
  noAddressWrap: {
    paddingVertical: 8,
  },
  noAddressText: {
    fontSize: 13,
    color: '#8A9298',
    marginBottom: 10,
  },
  addAddressBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderColor: TEAL,
    borderRadius: 10,
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('1%'),
    backgroundColor: '#E9F6FA',
  },
  addAddressBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: TEAL,
  },

  // ---- Change address picker ----
  addrOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  addrSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: wp('5%'),
    paddingTop: 16,
    paddingBottom: hp('3%'),
    maxHeight: hp('60%'),
  },
  addrSheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  addrList: { flexGrow: 0 },
  addrOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    marginBottom: 10,
  },
  addrOptionSelected: {
    borderColor: TEAL,
    backgroundColor: '#E9F6FA',
  },
  addrRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#C4C4C4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  addrRadioOn: { borderColor: TEAL, backgroundColor: TEAL },
  addrRadioTick: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  addrInfo: { flex: 1 },
  addrType: { fontSize: 14, fontWeight: '700', color: '#1A1A1A' },
  addrFull: { fontSize: 13, color: '#49535A', marginTop: 2, lineHeight: 18 },
  addrPhone: { fontSize: 12, color: '#8A9298', marginTop: 4 },

  // ---- Add more ----
  addMoreTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 10,
    marginLeft: wp('1%'),
  },
  addMoreRail: {
    paddingBottom: 4,
    paddingRight: wp('3%'),
  },
  addCard: {
    width: wp('30%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 7,
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  addImage: {
    width: '100%',
    height: wp('24%'),
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  addImageInner: {
    width: '100%',
    height: '100%',
  },
  addWishlist: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('6%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addWishlistIcon: {
    width: wp('3.2%'),
    height: wp('3.2%'),
    tintColor: '#9E9E9E',
  },
  addMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: hp('0.8%'),
    gap: wp('2%'),
  },
  addRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addRatingStar: {
    fontSize: wp('2.8%'),
    color: '#2E7D32',
    marginRight: wp('0.6%'),
  },
  addRatingText: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
    color: '#2E7D32',
  },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('2%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.4%'),
  },
  addBtnText: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
    color: GREEN,
  },
  // Stepper shown on an Add More card once the product is in the cart.
  addStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('2%'),
    overflow: 'hidden',
  },
  addStepBtn: {
    paddingHorizontal: wp('2%'),
    paddingVertical: hp('0.25%'),
  },
  addStepSign: {
    fontSize: wp('3.2%'),
    fontWeight: '700',
    color: GREEN,
  },
  addStepQty: {
    minWidth: wp('5%'),
    textAlign: 'center',
    fontSize: wp('3%'),
    fontWeight: '700',
    color: GREEN,
  },
  addName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 6,
  },
  addSub: {
    fontSize: 9,
    color: '#9A9A9A',
    marginTop: 1,
  },
  addPriceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  addPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  addMrp: {
    fontSize: 9,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 3,
  },
  addOff: {
    fontSize: 9,
    fontWeight: '700',
    color: GREEN,
    marginLeft: 3,
  },

  // ---- Billing ----
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  billLabel: {
    fontSize: 13,
    color: '#555555',
  },
  billValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  billSaving: {
    fontSize: 13,
    fontWeight: '600',
    color: GREEN,
  },
  billSubLabel: {
    fontSize: 11,
    color: '#9AA3B2',
    marginTop: 1,
  },
  // Opt-in donation row: tick box + label on the left, amount on the right.
  donationLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  donationBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#B6C2CE',
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  donationBoxActive: {
    borderColor: '#0E7C9D',
    backgroundColor: '#0E7C9D',
  },
  donationTick: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  // Applied-coupon blocks under "Coupon Discount": which coupon, on which shop's
  // subtotal, what it saved, plus a Remove that drops only that shop's coupon.
  couponAppliedList: {
    marginTop: 2,
    marginBottom: 4,
  },
  couponAppliedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#F7FAFB',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  // Flexes so the name wraps instead of pushing the amount out of the card, and
  // minWidth:0 lets it actually shrink inside the row on narrow screens.
  couponAppliedInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  couponAppliedName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A2F33',
  },
  couponAppliedMeta: {
    fontSize: 11,
    color: '#9AA3B2',
    marginTop: 1,
  },
  // Natural width, never shrinks: the amount and Remove always stay on-card.
  couponAppliedRight: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  couponAppliedAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
  },
  couponRemoveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E0583B',
    marginTop: 2,
  },
  billDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D8DCE2',
    marginVertical: 8,
  },
  billTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  billTotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  minOrderNote: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#C0392B',
  },

  // ---- Coupon Row ----
  couponRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 8,
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
  },
  couponRowSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: GREEN,
  },
  // couponRow inside a shop card: inset so it lines up with that shop's items.
  shopCouponRow: {
    marginHorizontal: 12,
    marginTop: 0,
  },
  couponLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  couponIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  couponInfo: {
    flex: 1,
  },
  couponRowLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: TEAL,
  },
  couponRowDesc: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  couponArrow: {
    fontSize: 18,
    color: TEAL,
    marginLeft: 8,
  },

  // ---- Bottom bar ----
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('4%'),
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 10,
  },
  payByWrap: {
    position: 'relative',
  },
  payBy: {
    justifyContent: 'center',
  },
  payMenu: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    marginBottom: 10,
    minWidth: wp('46%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECECEC',
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 12,
    zIndex: 50,
  },
  payMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('1.3%'),
    paddingHorizontal: wp('4%'),
  },
  payMenuText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#444444',
  },
  payMenuTextActive: {
    color: TEAL,
    fontWeight: '700',
  },
  payMenuTick: {
    fontSize: 13,
    fontWeight: '700',
    color: TEAL,
    marginLeft: wp('4%'),
  },
  payByChevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  payByLabel: {
    fontSize: 10,
    color: '#9A9A9A',
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  payByValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  payByValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  payByChevron: {
    width: wp('3.2%'),
    height: wp('3.2%'),
    marginLeft: 5,
    tintColor: '#1A1A1A',
  },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: wp('6%'),
  },
  placeOrderBtnDisabled: {
    backgroundColor: '#B0BEC5',
  },
  placeOrderTotal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginRight: wp('5%'),
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  // ---- Variant (quantity) picker modal ----
  variantOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  // Inside variantSheet because iOS ignores the padding of a SafeAreaView.
  variantSheetInner: { flexShrink: 1 },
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
    fontSize: wp('5%'),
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












