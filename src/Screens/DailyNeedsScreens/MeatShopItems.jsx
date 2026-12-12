import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  ImageBackground,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  StatusBar,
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
import MeatDetails from './MeatDetails';
import { getItemsList } from '../../api/catalog';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { getCategoryName } from '../../context/CategoryContext';
import { isItemUnavailable, UNAVAILABLE_LABEL } from '../../utils/availability';

const backIcon = require('../../assets/icons/back.png');
const heartIcon = require('../../assets/icons/heart.png');
const itemPlaceholder = require('../../assets/categoryImages/groceries.png');
const meatStorePlaceholder = require('../../assets/categoryImages/meat.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

// Map a backend item (grouped, with a `quantities[]` array) to the card shape.
// Preserves all backend identifiers needed for cart operations and order placement.
const toItemCard = (it, shopRating, shopTable, shop) => {
  const q = Array.isArray(it.quantities) && it.quantities.length ? it.quantities[0] : {};
  const price = Number(q.selling_price) || 0;
  const mrp = Number(q.actual_price) || price;
  const off =
    Number(q.discount_percentage) ||
    (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
  
  // Extract shop details
  // shop is the selectedShop from CategoryShops which has:
  // - shop_id, shop_name, shop_image (top-level properties)
  // - shop.name (from toShopRow transformation)
  // - shop.shop (full backend object with shop_name, shop_image, etc.)
  // Pattern matches FoodShopItems enrichment
  const shopId = shop?.shop_id || shop?.id || it.shop_id;
  const shopName = shop?.shop_name || shop?.name || it.shop_name || `Shop ${shopId}`;
  const shopImage = shop?.shop_image || shop?.image || it.shop_image || '';
  
  console.log('[toItemCard] enriching item:', {
    itemName: it.item_name,
    shopId,
    shopName,
    shopImage,
    shopHasTopLevelProps: !!(shop?.shop_id && shop?.shop_name),
    shopParam: !!shop,
  });
  
  return {
    id: it.item_name,
    name: it.item_name || '',
    image: it.item_image ? { uri: it.item_image } : itemPlaceholder,
    size: q.measurement_type || '',
    filterOne: (it.filter_one || '').toString(),
    rating: Number(it.rating) || Number(shopRating) || 4,
    price,
    mrp,
    off,
    quantity: q.measurement_type || '',
    quantities: it.quantities || [],
    // Include category fields for cart grouping (look up canonical category by sub_category_id)
    category: getCategoryName(it),
    item_id: it.item_id,
    item_image: it.item_image || '',
    item_description: it.item_description || '',
    category_id: it.category_id,
    category_name: it.category_name || 'Meat',
    sub_category_id: it.sub_category_id,
    sub_category_name: it.sub_category_name || 'Meat',
    shop_id: shopId,
    shop_name: shopName,
    shop_image: shopImage,
    filter_one: it.filter_one || '',
    admin_percentage: it.admin_percentage,
  };
};

const filterMatches = (itemTag, filterName) => {
  const a = (itemTag || '').toLowerCase().trim();
  const b = (filterName || '').toLowerCase().trim();
  return !!a && !!b && (a.includes(b) || b.includes(a));
};

const ItemCard = ({ item, qty = 0, onAdd, onDec, cartEnabled, source, onOpen }) => {
  // Inactive in this shop: real details shown, ordering blocked.
  const unavailable = isItemUnavailable(item);
  return (
  <TouchableOpacity style={[styles.card, unavailable && styles.cardUnavailable]} activeOpacity={0.9} onPress={() => onOpen && onOpen(item)}>
    <View style={styles.cardImage}>
      <Image source={item.image} style={styles.cardImageInner} resizeMode="cover" />

      <WishlistHeart
        entry={toWishlistEntry(item, source)}
        buttonStyle={styles.wishlistBtn}
        iconStyle={styles.wishlistIcon}
      />

      <View style={styles.ratingBadge}>
        <Text style={styles.ratingStar}>★</Text>
        <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
      </View>

      {cartEnabled && (
        <View style={styles.addOnImage}>
          {qty > 0 ? (
            <View style={styles.qtyStepper}>
              <TouchableOpacity style={styles.qtyBtn} activeOpacity={0.7} onPress={() => onDec && onDec(item.id)}>
                <Text style={styles.qtySign}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{qty}</Text>
              <TouchableOpacity style={styles.qtyBtn} activeOpacity={unavailable ? 1 : 0.7} disabled={unavailable} onPress={() => {
                console.log('[ItemCard] incrementing item:', { id: item.id, shopName: item.shop_name, shopImage: item.shop_image });
                onAdd && onAdd(item);
              }}>
                <Text style={styles.qtySign}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={[styles.addBtn, unavailable && styles.addBtnDisabled]} activeOpacity={unavailable ? 1 : 0.8} disabled={unavailable} onPress={() => {
              console.log('[ItemCard] adding item:', { id: item.id, shopName: item.shop_name, shopImage: item.shop_image });
              onAdd && onAdd(item);
            }}>
              <Text style={styles.addBtnText}>ADD</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>

    {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}

    <Text style={styles.cardName} numberOfLines={1}>
      {item.name}
    </Text>

    <View style={styles.priceLine}>
      <Text style={styles.price}>₹{item.price}</Text>
      {item.mrp > item.price && <Text style={styles.mrp}>₹{item.mrp}</Text>}
      {item.off > 0 && <Text style={styles.off}>{item.off}% off</Text>}
      {!!item.size && (
        <View style={styles.sizePill}>
          <Text style={styles.sizeText}>{item.size}</Text>
        </View>
      )}
    </View>
  </TouchableOpacity>
  );
};

/**
 * Meat shop items screen with shop details header.
 * Shows shop info (name, rating, address, distance) prominently at the top,
 * then the items grid below.
 */
const MeatShopItems = ({ visible, onClose, shop, filters = [], cart = {}, onAdd, onDec, onRemove, customer, location, categoryName }) => {
  const insets = useSafeAreaInsets();
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [items, setItems] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [shopRating, setShopRating] = useState(4);
  const [isShopInactive, setIsShopInactive] = useState(false);

  const tableName = shop?.shop_items_tb_nm;
  const shopId = shop?.shop_id;

  useEffect(() => {
    if (visible) setActiveFilter('All');
  }, [visible, shopId]);
  const cartEnabled = typeof onAdd === 'function';

  console.log('[MeatShopItems] render with shop:', {
    hasShop: !!shop,
    shopId,
    shopName: shop?.shop_name || shop?.name,
    hasShopImage: !!shop?.shop_image,
  });

  // Calculate shop status on mount/change
  useEffect(() => {
    if (!shop) return;
    
    // Check if shop is explicitly marked inactive
    let status = !(shop.shop_active_status === 1 || shop.shop_active_status === '1');
    let currentTimeForLog = 'not compared';
    
    // If marked active, check operating hours
    if (status) {
      const now = new Date();
      const currentTimeHours = now.getHours();
      const currentTimeMinutes = now.getMinutes();
      const currentTime = currentTimeHours * 60 + currentTimeMinutes;
      currentTimeForLog = `${currentTimeHours}:${String(currentTimeMinutes).padStart(2, '0')} (${currentTime} minutes)`;
      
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
            console.log('[MeatShopItems] Error parsing time slot:', e.message);
          }
        });
        status = isWithinOperatingHours;
      }
    }
    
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
      currentTime: currentTimeForLog,
      finalStatus: status ? 'OPEN' : 'CLOSING',
    });
    setIsShopInactive(!status);
  }, [shop]);

  useEffect(() => {
    if (!visible) return;
    if (!tableName || shopId == null) { setRefreshing(false); return; }
    let cancelled = false;
    if (refreshKey === 0) setItems(null);
    if (shop?.rating) setShopRating(Number(shop.rating));
    
    getItemsList(tableName, shopId)
      .then(list => {
        if (cancelled) return;
        console.log('[MeatShopItems] loaded %d items for shop %s', list.length, shop?.name || shop?.shop?.shop_name);
        const mappedItems = list.map(it => {
          const itemData = {
            ...toItemCard(it, shop?.rating || 4, tableName, shop),
            category: categoryName || it.sub_category_name || it.category_name || 'Meat',
          };
          return itemData;
        });
        if (mappedItems.length > 0) {
          console.log('[MeatShopItems] enriched first item:', {
            id: mappedItems[0]?.id,
            shop_name: mappedItems[0]?.shop_name,
            shop_image: mappedItems[0]?.shop_image,
          });
        }
        setItems(mappedItems);
      })
      .catch(e => {
        console.log('[MeatShopItems] getItemsList error:', e.message);
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, tableName, shopId, categoryName, shop, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  const chips = useMemo(() => {
    const names = [];
    (filters || []).forEach(f => {
      if (f.filter_name && !names.includes(f.filter_name)) names.push(f.filter_name);
    });
    return ['All', ...names];
  }, [filters]);

  const shownItems = useMemo(() => {
    const list = items || [];
    if (activeFilter === 'All') return list;
    return list.filter(it => filterMatches(it.filterOne, activeFilter));
  }, [items, activeFilter]);

  const qtyOf = id => (cart[id] ? cart[id].qty : 0);
  const entries = Object.values(cart);
  const count = entries.reduce((s, e) => s + e.qty, 0);
  const total = entries.reduce((s, e) => s + e.qty * e.item.price, 0);

  console.log('[MeatShopItems] cart state:', { cartKeys: Object.keys(cart), count, total, entries: entries.length });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Hero with shop details */}
          <ImageBackground
            source={shop?.image || meatStorePlaceholder}
            style={styles.hero}
            imageStyle={styles.heroImageStyle}
            resizeMode="cover"
          >
            <LinearGradient
              colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.75)']}
              style={styles.heroOverlay}
            />

            <View style={[styles.heroContent, { paddingTop: insets.top + 10 }]}>
              <View style={styles.heroTopRow}>
                <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
                  <Image source={backIcon} style={styles.heroBack} resizeMode="contain" />
                </TouchableOpacity>
                <Text style={styles.heroTitle}>
                  {shop?.name || 'Meat Shop'}
                </Text>
                {/* <TouchableOpacity style={styles.heroKebabBtn} activeOpacity={0.7}>
                  <Text style={styles.heroKebab}>⋮</Text>
                </TouchableOpacity> */}
              </View>

              <Text style={styles.heroMeta}>
                {shop?.distance || '24 mins'} | {shop?.area || 'Locality'}
              </Text>

              <View style={styles.heroRatingRow}>
                <Text style={styles.heroStars}>★★★★★</Text>
                <Text style={styles.heroRatingText}>( {shop?.ratingCount || '600+'} ratings )</Text>
              </View>
            </View>
          </ImageBackground>

          {/* Items grid */}
          {items == null ? (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={TEAL} />
            </View>
          ) : (
            <>
              {/* Filter chips */}
              {chips.length > 1 && (
                <View style={styles.filterBar}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterRow}
                  >
                    {chips.map(name => {
                      const active = activeFilter === name;
                      return (
                        <TouchableOpacity
                          key={name}
                          style={[styles.chip, active && styles.chipActive]}
                          activeOpacity={0.8}
                          onPress={() => setActiveFilter(name)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>{name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View style={styles.gridContent}>
                <View style={styles.gridWrap}>
                  {shownItems.map(item => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      qty={qtyOf(item.id)}
                      onAdd={onAdd}
                      onDec={onDec}
                      cartEnabled={cartEnabled}
                      source={{ table_name: tableName }}
                      onOpen={setDetailProduct}
                    />
                  ))}
                </View>
                {shownItems.length === 0 && (
                  <Text style={styles.noItems}>No items available for this filter</Text>
                )}
              </View>
            </>
          )}
        </ScrollView>

        {/* Cart bar + modal */}
        {cartEnabled && (
          <>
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
              categoryId={2}
              onNavigateToOrders={() => {
                // Close all screens to get back to HomeScreen which can navigate to OrdersScreen
                setCartOpen(false);
                onClose();
              }}
              onNavigateToGrocery={() => {
                // Close all screens to get back to GroceryHomeScreen
                setCartOpen(false);
                onClose();
              }}
            />
          </>
        )}

        {/* Meat product details modal */}
        <MeatDetails
          visible={!!detailProduct}
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onAdd={onAdd}
          onDec={onDec}
          currentQty={detailProduct ? qtyOf(detailProduct.id) : 0}
          shopStatusMap={{ [String(shopId)]: { is_active: !isShopInactive } }}
          cartEntries={Object.values(cart)}
          cartCount={Object.values(cart).reduce((s, e) => s + e.qty, 0)}
          cartTotal={Object.values(cart).reduce((s, e) => s + (Number(e.item.price) || 0) * e.qty, 0)}
          onCartPress={() => setCartOpen(true)}
        />
      </View>
    </Modal>
  );
};

export default MeatShopItems;

const styles = StyleSheet.create({
  // Inactive in this shop (item-level active_status '1').
  cardUnavailable: { opacity: 0.72 },
  unavailableTag: {
    fontSize: wp('2.9%'),
    fontWeight: '700',
    color: '#C2410C',
    marginTop: 2,
  },
  addBtnDisabled: { backgroundColor: '#E6E8EA', borderColor: '#E6E8EA' },
  addBtnTextDisabled: { color: '#9AA0A6' },

  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('14%'),
  },

  // ---- Hero ----
  hero: {
    height: hp('30%'),
    backgroundColor: '#022138',
  },
  heroImageStyle: {
    opacity: 0.55,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroContent: {
    paddingHorizontal: wp('4%'),
    justifyContent: 'flex-start',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp('2%'),
    marginBottom: hp('2%'),
  },
  heroBack: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: '#FFFFFF',
  },
  heroTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginLeft: 14,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroKebabBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroKebab: {
    fontSize: 18,
    fontWeight: '700',
    color: GREEN,
    lineHeight: 18,
  },
  heroMeta: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: hp('1%'),
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroStars: {
    fontSize: 16,
    color: '#FFC107',
    letterSpacing: 2,
  },
  heroRatingText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginLeft: 10,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // ---- Filter chips ----
  filterBar: {
    paddingVertical: 12,
    paddingHorizontal: wp('4%'),
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  filterRow: {
    paddingRight: wp('4%'),
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    marginRight: 10,
  },
  chipActive: {
    backgroundColor: TEAL,
    borderColor: TEAL,
  },
  chipText: {
    fontSize: 13,
    color: '#444444',
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },

  // ---- Grid ----
  gridContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: 12,
    paddingBottom: hp('2%'),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    marginBottom: 16,
  },
  cardImage: {
    width: '100%',
    height: wp('40%'),
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    position: 'relative',
  },
  cardImageInner: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 2,
  },
  wishlistIcon: {
    width: wp('5%'),
    height: wp('5%'),
  },
  ratingBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: GREEN,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  ratingStar: {
    fontSize: 12,
    color: '#FFFFFF',
    marginRight: 2,
  },
  ratingText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  addOnImage: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    zIndex: 1,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  qtyBtn: {
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  qtySign: {
    fontSize: 14,
    fontWeight: '700',
    color: TEAL,
  },
  qtyValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#333333',
    marginHorizontal: 4,
  },
  addBtn: {
    backgroundColor: TEAL,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 8,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  mrp: {
    fontSize: 11,
    color: '#CCCCCC',
    textDecorationLine: 'line-through',
    marginLeft: 4,
  },
  off: {
    fontSize: 11,
    fontWeight: '700',
    color: GREEN,
    marginLeft: 4,
  },
  sizePill: {
    backgroundColor: '#F0F0F0',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 4,
  },
  sizeText: {
    fontSize: 10,
    color: '#666666',
    fontWeight: '500',
  },
  loader: {
    height: hp('50%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  noItems: {
    textAlign: 'center',
    fontSize: 14,
    color: '#999999',
    marginTop: 40,
  },
});
