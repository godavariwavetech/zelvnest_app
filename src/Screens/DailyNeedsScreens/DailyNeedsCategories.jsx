import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StatusBar,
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
import { getShopSubCategories } from '../../api/categories';
import { getItemsList, getShopListFull } from '../../api/catalog';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { getCategoryName } from '../../context/CategoryContext';
import { qtyOf, findCartKey } from '../../utils/groceryCart';

const heartIcon = require('../../assets/icons/heart.png');
const filterIcon = require('../../assets/icons/Filter.png');

// Daily-essentials browse screen (opened from the GroceryHomeScreen banner).
// Left sidebar  = the distinct subcategories present in the items.
// Right grid    = all daily-essentials items from /getitemslist with shop_id 0
//                 (every shop's z_daily_essentials_item_lst_t items), filtered by
//                 the selected sidebar category. Each item keeps its `quantities`
//                 so multi-size products get the variant picker.
const GROCERY_CATEGORY_ID = 2;
const LOCATION_ID = 1;
// Daily-essentials items live in this shared table; shop_id 0 = every shop.
const ITEMS_TABLE = 'z_daily_essentials_item_lst_t';
const ALL_ID = 'ALL';

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

// Bundled fallbacks for when an API image is empty/broken.
const sideFallback = require('../../assets/categoryImages/groceries.png');
const itemPlaceholder = require('../../assets/categoryImages/groceries.png');

// Map a grouped /getitemslist row (z_daily_essentials_item_lst_t) to the
// ProductCard shape — priced from its first quantity variant, keeping the full
// `quantities` list for the variant picker and sub_category for the sidebar.
// price/mrp/rating must be numbers (card calls toFixed/toLocaleString).
const toProduct = it => {
  const q = (it.quantities && it.quantities[0]) || {};
  
  // Determine category: look up canonical category by sub_category_id
  const categoryName = getCategoryName(it);
  
  // Normalize sub_category_name to Title Case (consistent grouping in cart)
  const normalizedSubCatName = (it.sub_category_name || 'Grocery')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  
  return {
    id: it.item_name,
    name: it.item_name || '',
    sub: it.item_description || q.measurement_type || '',
    image: it.item_image ? { uri: it.item_image } : null,
    tint: '#EAF5E6',
    rating: Number(it.rating) || 4,
    price: Number(q.selling_price) || 0,
    mrp: Number(q.actual_price) || 0,
    off: Number(q.discount_percentage) || 0,
    measurement: q.measurement_type || '',
    quantity: q.measurement_type || '',
    quantities: it.quantities || [],
    // Include category fields for cart grouping
    category: categoryName,
    // Backend identifiers
    item_id: it.item_id,
    item_image: it.item_image || '',
    category_id: it.category_id,
    category_name: it.category_name || '',
    sub_category_id: it.sub_category_id,
    sub_category_name: normalizedSubCatName,
    shop_id: it.shop_id,
  };
};

const CategoryItem = ({ item, active, onPress }) => {
  const [imgError, setImgError] = useState(false);
  // Prefer the remote API image; fall back to the bundled icon if empty/broken.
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

// onAdd/onDec are bound to this product by the parent (which opens the variant
// picker for multi-quantity items), so they take no args here.
const ProductCard = ({ item, qty = 0, onAdd, onDec, onOpen, isInactiveShop = false }) => {
  // All items here come from the shared daily-essentials table (shop_id 0).
  const wishlistSource = { table_name: ITEMS_TABLE, shop_id: item.shop_id ?? '0' };
  const [imgError, setImgError] = useState(false);
  const source = item.image && !imgError ? item.image : itemPlaceholder;
  return (
    <TouchableOpacity 
      style={[styles.card, isInactiveShop && styles.cardMuted]} 
      activeOpacity={0.85} 
      onPress={() => onOpen && onOpen(item)}
    >
      <View style={[styles.cardImage, { backgroundColor: item.tint }]}>
        <Image
          source={source}
          style={[styles.cardImageInner, isInactiveShop && styles.cardImageMuted]}
          resizeMode="cover"
          onError={() => setImgError(true)}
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
          entry={toWishlistEntry(item, wishlistSource)}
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
                onPress={() => !isInactiveShop && onDec && onDec()}
                disabled={isInactiveShop}
              >
                <Text style={styles.qtySign}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{qty}</Text>
              <TouchableOpacity 
                style={styles.qtyBtn} 
                activeOpacity={0.7} 
                onPress={() => !isInactiveShop && onAdd && onAdd()}
                disabled={isInactiveShop}
              >
                <Text style={styles.qtySign}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={[styles.addBtn, isInactiveShop && styles.addBtnMuted]} 
              activeOpacity={isInactiveShop ? 0.5 : 0.8} 
              onPress={() => !isInactiveShop && onAdd && onAdd()}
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
};

const GroceryProductsScreen = ({
  visible,
  onClose,
  categoryId = GROCERY_CATEGORY_ID,
  locationId = LOCATION_ID,
  cart = {},
  onAdd,
  onDec,
  onRemove,
  // Needed so the in-screen cart can resolve the account + delivery location.
  customer,
  location,
  // Navigation callback to open the Wishlist screen
  onNavigateToWishlist,
}) => {
  const insets = useSafeAreaInsets();
  const [cartOpen, setCartOpen] = useState(false);
  // All daily-essentials items (grouped, with quantities). null = still loading.
  const [allItems, setAllItems] = useState(null);
  // sub_category_id -> image, used to give the sidebar nicer icons.
  const [subImages, setSubImages] = useState({});
  // Shop status map: shop_id -> { is_active, shop_name, ... }
  const [shopStatusMap, setShopStatusMap] = useState({});
  // Selected left-sidebar category. ALL_ID = the "All" chip (shown selected on
  // open, since we start by showing every item); otherwise a sub_category_id.
  const [activeSubId, setActiveSubId] = useState(ALL_ID);
  // Variant picker for multi-quantity products.
  const [pickerProduct, setPickerProduct] = useState(null);
  const [pickerVariant, setPickerVariant] = useState(null);
  // Product details modal
  const [detailProduct, setDetailProduct] = useState(null);

  // Load every shop's daily-essentials items (shop_id 0) + subcategory icons + shop status.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    setAllItems(null);
    setActiveSubId(ALL_ID);
    
    // Load items first to get unique shop IDs
    getItemsList(ITEMS_TABLE, 0)
      .then(list => {
        console.log('[DailyNeeds] loaded %d item(s) across all shops', list.length);
        if (cancelled) return;
        
        // Extract unique shop IDs from items
        const uniqueShopIds = new Set();
        list.forEach(item => {
          if (item.shop_id) {
            uniqueShopIds.add(String(item.shop_id));
          }
        });
        const shopIdsList = Array.from(uniqueShopIds).join(',');
        console.log('[DailyNeeds] Found unique shop IDs:', shopIdsList);
        
        // Now load shop status for these specific shops
        if (shopIdsList) {
          getShopListFull({ shopIds: shopIdsList, categoryId: GROCERY_CATEGORY_ID, locationId: LOCATION_ID })
            .then(({ shops }) => {
              if (cancelled) return;
              const statusMap = {};
              const now = new Date();
              const currentTimeHours = now.getHours();
              const currentTimeMinutes = now.getMinutes();
              const currentTime = currentTimeHours * 60 + currentTimeMinutes; // Convert to minutes for comparison
              
              console.log('[DailyNeeds] Current time:', `${currentTimeHours}:${String(currentTimeMinutes).padStart(2, '0')}`, `(${currentTime} minutes)`);
              
              shops.forEach(shop => {
                console.log('[DailyNeeds] ========== Shop:', shop.shop_name, '==========');
                console.log('  shop_id:', shop.shop_id);
                console.log('  shop_active_status:', shop.shop_active_status);
                console.log('  shop_open_time_1:', shop.shop_open_time_1, 'shop_close_time_1:', shop.shop_close_time_1);
                console.log('  shop_open_time_2:', shop.shop_open_time_2, 'shop_close_time_2:', shop.shop_close_time_2);
                console.log('  shop_open_time:', shop.shop_open_time, 'shop_close_time:', shop.shop_close_time);
                
                // Shop is INACTIVE if shop_active_status === 1, so is_active should be false
                const isInactive = shop.shop_active_status === 1 || shop.shop_active_status === '1';
                let isActive = !isInactive;
                console.log('  After active_status check - isActive:', isActive);
                
                // If shop is marked active, also check operating hours
                if (isActive) {
                  let isWithinOperatingHours = false;
                  
                  // Check all possible time slot combinations
                  const timeSlots = [];
                  
                  if (shop.shop_open_time_1 && shop.shop_close_time_1) {
                    timeSlots.push({ 
                      open: shop.shop_open_time_1, 
                      close: shop.shop_close_time_1,
                      label: 'slot_1'
                    });
                  }
                  if (shop.shop_open_time_2 && shop.shop_close_time_2) {
                    timeSlots.push({ 
                      open: shop.shop_open_time_2, 
                      close: shop.shop_close_time_2,
                      label: 'slot_2'
                    });
                  }
                  if (shop.shop_open_time && shop.shop_close_time) {
                    timeSlots.push({ 
                      open: shop.shop_open_time, 
                      close: shop.shop_close_time,
                      label: 'default'
                    });
                  }
                  
                  console.log('  Valid time slots:', timeSlots.length);
                  
                  if (timeSlots.length > 0) {
                    // Check if current time falls within ANY of the time slots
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
                        
                        console.log(`  ${slot.label}: ${slot.open} (${openTimeMinutes}min) to ${slot.close} (${closeTimeMinutes}min)`);
                        
                        let isInThisSlot = false;
                        if (closeTimeMinutes > openTimeMinutes) {
                          // Normal case: open time < close time (e.g., 9 AM - 5 PM)
                          isInThisSlot = currentTime >= openTimeMinutes && currentTime < closeTimeMinutes;
                        } else {
                          // Overnight case: open time > close time (e.g., 9 PM - 6 AM)
                          isInThisSlot = currentTime >= openTimeMinutes || currentTime < closeTimeMinutes;
                        }
                        console.log(`    Within this slot? ${isInThisSlot}`);
                        
                        if (isInThisSlot) {
                          isWithinOperatingHours = true;
                        }
                      } catch (e) {
                        console.log(`    Error parsing time slot: ${e.message}`);
                      }
                    });
                    
                    isActive = isWithinOperatingHours;
                    console.log('  After time check - isActive:', isActive);
                  } else {
                    console.log('  No valid time slots found - keeping isActive as true');
                  }
                }
                
                statusMap[String(shop.shop_id)] = {
                  is_active: isActive,
                  shop_name: shop.shop_name,
                };
                console.log('  FINAL: is_active =', isActive);
              });
              setShopStatusMap(statusMap);
              console.log('[DailyNeeds] ========== Final shop status map ==========');
              console.log(statusMap);
            })
            .catch(e => console.log('[DailyNeeds] getShopListFull error:', e.message));
        }
        
        setAllItems(list.map(toProduct));
      })
      .catch(e => {
        console.log('[DailyNeeds] getItemsList error:', e.message);
        if (!cancelled) setAllItems([]);
      });
    
    getShopSubCategories(GROCERY_CATEGORY_ID, locationId)
      .then(list => {
        if (cancelled) return;
        const m = {};
        list.forEach(s => {
          m[String(s.sub_category_id)] = s.sub_category_image;
        });
        setSubImages(m);
      })
      .catch(e => console.log('[DailyNeeds] getShopSubCategories error:', e.message));
    return () => {
      cancelled = true;
    };
  }, [visible, categoryId, locationId]);

  // Left sidebar = "All" + the distinct subcategories present in the items.
  const categories = [{ id: ALL_ID, label: 'All' }];
  const seenCats = new Set();
  (allItems || []).forEach(p => {
    const key = String(p.sub_category_id);
    if (p.sub_category_id != null && !seenCats.has(key)) {
      seenCats.add(key);
      categories.push({ id: p.sub_category_id, label: p.sub_category_name || 'Others' });
    }
  });

  // Right grid = all items when nothing (or "All") is selected, else only the
  // selected subcategory's items. Don't filter - show all items but mark inactive as muted.
  const gridItems =
    activeSubId == null || activeSubId === ALL_ID
      ? allItems || []
      : (allItems || []).filter(p => String(p.sub_category_id) === String(activeSubId));

  const onCategoryPress = subId => setActiveSubId(subId);

  // --- Variant selection (same `${id}::${variantId}` keying as the other
  // grocery screens, so cart lines merge instead of duplicating) ---
  const isMultiVariant = p => Array.isArray(p.quantities) && p.quantities.length > 1;
  // Resolved through the shared helper so it matches every other screen's cart.
  const qtyForProduct = p => qtyOf(cart, p);
  // The context merges the variant's price/size/name and keys the line canonically.
  const addVariant = (p, q) => onAdd && onAdd(p, q);
  const handleAddProduct = p => {
    if (isMultiVariant(p)) {
      setPickerProduct(p);
      setPickerVariant(null);
    } else if (onAdd) {
      onAdd(p);
    }
  };
  const handleDecProduct = p => {
    const key = findCartKey(cart, p);
    if (key) onDec && onDec(key);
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
              {/* <Text style={styles.backArrow}>←</Text> */}
              <Image source={require('../../assets/icons/back.png')} style={styles.backArrow} resizeMode="contain" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Daily Needs</Text>
            <TouchableOpacity style={styles.headerHeart} activeOpacity={0.7} onPress={() => {
              onClose(); // Close the modal first
              // Open Wishlist screen (using profile screen system)
              if (onNavigateToWishlist) {
                onNavigateToWishlist('wishlist');
              }
            }}>
              <Image source={heartIcon} style={styles.headerHeartIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          {/* Search + Filter */}
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              {/* <Text style={styles.searchIcon}>🔍</Text> */}
              <Image source={require('../../assets/icons/search.png')} style={styles.searchIcon} resizeMode="contain" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search here"
                placeholderTextColor="#9AA5A9"
              />
            </View>
            <TouchableOpacity style={styles.filterBtn} activeOpacity={0.8}>
              <Image source={filterIcon} style={styles.filterIcon} resizeMode="contain" />
              <Text style={styles.filterText}>Filter</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Body: sidebar + product grid */}
        <View style={styles.body}>
          {/* Sidebar — fixed-width wrapper clamps the ScrollView (which otherwise
              grows to its content width) to styles.sidebarWrap. */}
          <View style={styles.sidebarWrap}>
            <ScrollView
              style={styles.sidebar}
              contentContainerStyle={styles.sidebarContent}
              showsVerticalScrollIndicator={false}
            >
              {categories.map(c => (
                <CategoryItem
                  key={c.id}
                  item={{ uri: c.id === ALL_ID ? null : subImages[String(c.id)], label: c.label }}
                  active={String(activeSubId) === String(c.id)}
                  onPress={() => onCategoryPress(c.id)}
                />
              ))}
              {allItems == null && <Text style={styles.sideStatus}>Loading…</Text>}
            </ScrollView>
          </View>

          {/* Product grid */}
          <ScrollView
            style={styles.grid}
            contentContainerStyle={styles.gridContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.gridWrap}>
              {gridItems.map(p => {
                const shopId = String(p.shop_id || '0');
                const isInactive = shopStatusMap[shopId] && !shopStatusMap[shopId].is_active;
                return (
                  <ProductCard
                    key={p.id}
                    item={p}
                    qty={qtyForProduct(p)}
                    onAdd={() => handleAddProduct(p)}
                    onDec={() => handleDecProduct(p)}
                    onOpen={setDetailProduct}
                    isInactiveShop={isInactive}
                  />
                );
              })}
            </View>
            {allItems != null && gridItems.length === 0 && (
              <Text style={styles.emptyText}>No items available.</Text>
            )}
          </ScrollView>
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

        {/* Product details modal */}
        <ProductDetails
          visible={!!detailProduct}
          product={detailProduct}
          related={detailProduct ? allItems.filter(p => p.id !== detailProduct.id) : []}
          wishlistSource={{ table_name: ITEMS_TABLE, shop_id: '0' }}
          onClose={() => setDetailProduct(null)}
          onOpen={setDetailProduct}
          cart={cart}
          onAdd={onAdd}
          onDec={onDec}
          onAddVariant={addVariant}
          shopStatusMap={shopStatusMap}
          cartEntries={Object.values(cart)}
          cartCount={Object.values(cart).reduce((s, e) => s + e.qty, 0)}
          cartTotal={Object.values(cart).reduce((s, e) => s + (Number(e.item.price) || 0) * e.qty, 0)}
          onCartPress={() => setCartOpen(true)}
        />

        {/* Variant (quantity) picker for multi-quantity products. */}
        {pickerProduct && isMultiVariant(pickerProduct) && (
          <Modal
            visible
            transparent
            animationType="slide"
            onRequestClose={() => setPickerProduct(null)}
          >
            <View style={styles.variantOverlay}>
              <View style={styles.variantSheet}>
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
              </View>
            </View>
          </Modal>
        )}
      </View>
    </Modal>
  );
};

export default GroceryProductsScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Header ----
  topGradient: {
    // wraps header + search row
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

  // ---- Body ----
  body: {
    flex: 1,
    flexDirection: 'row',
  },

  // ---- Sidebar ----
  // Fixed-width wrapper that actually clamps the column width (a bare ScrollView
  // in a row grows to its content). Change this one value to resize the sidebar.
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
  sideStatus: {
    textAlign: 'center',
    color: '#888',
    fontSize: 12,
    marginTop: hp('4%'),
  },
  emptyText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 14,
    marginTop: hp('6%'),
  },

  // ---- Product grid ----
  // flex:1 so the grid fills the space next to the fixed-width sidebar; without
  // it the row layout is unstable and the sidebar appears to resize.
  grid: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: wp('1.5%'),
    paddingTop: 10,
    paddingBottom: hp('12%'),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '49%',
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
    height: wp('30%'),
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
    left: wp('1.5%'),
    bottom: hp('0.6%'),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: wp('2%'),
    paddingHorizontal: wp('1.6%'),
    paddingVertical: hp('0.3%'),
  },
  ratingStar: {
    fontSize: wp('2.7%'),
    color: '#2E7D32',
    marginRight: wp('0.6%'),
  },
  ratingText: {
    fontSize: wp('2.9%'),
    fontWeight: '700',
    color: '#2E7D32',
  },
  addOnImage: {
    position: 'absolute',
    right: wp('1.5%'),
    bottom: hp('0.6%'),
  },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('2%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.4%'),
    backgroundColor: '#FFFFFF',
  },
  addBtnMuted: {
    borderColor: '#CCCCCC',
    backgroundColor: '#F5F5F5',
  },
  addBtnText: {
    fontSize: wp('2.8%'),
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
    paddingHorizontal: wp('1.2%'),
    paddingVertical: hp('0.3%'),
  },
  qtySign: {
    fontSize: wp('3%'),
    fontWeight: '700',
    color: GREEN,
  },
  qtyValue: {
    minWidth: wp('5%'),
    textAlign: 'center',
    fontSize: wp('3%'),
    fontWeight: '700',
    color: GREEN,
  },
  cardName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 7,
  },
  cardSub: {
    fontSize: 11,
    color: '#8A8A8A',
    marginTop: 2,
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
