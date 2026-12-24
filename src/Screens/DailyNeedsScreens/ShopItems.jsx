import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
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
import { getItemsList, getMainFilters } from '../../api/catalog';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { getCategoryName } from '../../context/CategoryContext';
import { isItemUnavailable, UNAVAILABLE_LABEL } from '../../utils/availability';
import { useAvailabilityRefresh } from '../../hooks/useAvailabilityRefresh';

const backIcon = require('../../assets/icons/back.png');
const heartIcon = require('../../assets/icons/heart.png');
const itemPlaceholder = require('../../assets/categoryImages/groceries.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

// Map a backend item (grouped, with a `quantities[]` array) to the card shape.
// We show the first quantity's price/size on the card.
const toItemCard = it => {
  const q = Array.isArray(it.quantities) && it.quantities.length ? it.quantities[0] : {};
  const price = Number(q.selling_price) || 0;
  const mrp = Number(q.actual_price) || price;
  const off =
    Number(q.discount_percentage) ||
    (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
  
  return {
    id: q.id ?? it.item_name,
    name: it.item_name || '',
    image: it.item_image ? { uri: it.item_image } : itemPlaceholder,
    size: q.measurement_type || '',
    filterOne: (it.filter_one || '').toString(),
    rating: Number(it.rating) || 4,
    price,
    mrp,
    off,
    // Include category fields for cart grouping (look up canonical category by sub_category_id)
    category: getCategoryName(it),
    sub_category_name: it.sub_category_name || '',
    category_name: it.category_name || '',
    // Keep other item fields for cart operations
    item_id: it.item_id,
    item_image: it.item_image,
    item_description: it.item_description,
    quantities: it.quantities || [],
    sub_category_id: it.sub_category_id,
    category_id: it.category_id,
    shop_id: it.shop_id,
  };
};

// Loose match so a filter like "bone" still matches an item tagged "boneless".
const filterMatches = (itemTag, filterName) => {
  const a = (itemTag || '').toLowerCase().trim();
  const b = (filterName || '').toLowerCase().trim();
  return !!a && !!b && (a.includes(b) || b.includes(a));
};

const ItemCard = ({ item, qty = 0, onAdd, onDec, cartEnabled, source }) => {
  // Inactive in this shop: real details shown, ordering blocked.
  const unavailable = isItemUnavailable(item);
  return (
  <View style={[styles.card, unavailable && styles.cardUnavailable]}>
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
              <TouchableOpacity style={styles.qtyBtn} activeOpacity={unavailable ? 1 : 0.7} disabled={unavailable} onPress={() => onAdd && onAdd(item)}>
                <Text style={[styles.qtySign, unavailable && styles.addBtnTextDisabled]}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={[styles.addBtn, unavailable && styles.addBtnDisabled]} activeOpacity={unavailable ? 1 : 0.8} disabled={unavailable} onPress={() => onAdd && onAdd(item)}>
              <Text style={[styles.addBtnText, unavailable && styles.addBtnTextDisabled]}>ADD</Text>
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
  </View>
  );
};

/**
 * Generic shop-items screen.
 * Loads a single shop's items via /getitemslist and shows the shop's filter
 * chips (from /getshoplist) below the header. Tapping a chip narrows the grid
 * by the item's `filter_one` tag. Cart UI appears only when `onAdd` is provided.
 *
 * @param {object}   props.shop     Tapped shop ({ shop_items_tb_nm, shop_id, name, image, ... }).
 * @param {object[]} props.filters  Filter rows relevant to this shop ([{ filter_name }]).
 */
const ShopItems = ({ visible, onClose, shop, filters = [], cart = {}, onAdd, onDec, onRemove, customer, location, categoryName }) => {
  const insets = useSafeAreaInsets();
  const [cartOpen, setCartOpen] = useState(false);
  // Items for this shop (null = still loading).
  const [items, setItems] = useState(null);
  // Active filter chip ('All' = no filter).
  const [activeFilter, setActiveFilter] = useState('All');
  // The subcategory's master filters (main_filter_tbl), loaded once the items
  // reveal which subcategory this shop sells.
  const [mainFilters, setMainFilters] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Silent reload every minute (and on returning to the app) so availability
  // that changes while this screen is open is picked up from the backend.
  useAvailabilityRefresh(visible, () => setRefreshKey(key => key + 1));

  const tableName = shop?.shop_items_tb_nm;
  const shopId = shop?.shop_id;
  const cartEnabled = typeof onAdd === 'function';

  useEffect(() => {
    if (visible) setActiveFilter('All');
  }, [visible, shopId]);

  const subCategoryId = (items || []).find(it => it.sub_category_id != null)?.sub_category_id;
  useEffect(() => {
    if (!visible || subCategoryId == null) {
      setMainFilters([]);
      return undefined;
    }
    let cancelled = false;
    getMainFilters(subCategoryId).then(list => {
      if (!cancelled) setMainFilters(list);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, subCategoryId]);

  // Load the shop's items when the screen opens / the shop changes.
  useEffect(() => {
    if (!visible || !tableName || shopId == null) return;
    let cancelled = false;
    if (refreshKey === 0) setItems(null);
    getItemsList(tableName, shopId)
      .then(list => {
        if (cancelled) return;
        // Tag each item with its category (the tapped Explore Category name, e.g.
        // "Meat") so the cart groups it under the right header instead of
        // defaulting to "Groceries". Fall back to the item's own category fields.
        setItems(
          list.map(it => ({
            ...toItemCard(it),
            category: categoryName || it.sub_category_name || it.category_name || '',
            // Same reason as the water tins: DailyNeedsCart groups by shop_id but
            // heads each group with item.shop_name, so without these the heading
            // reads `Shop ${shop_id}`. The tapped shop already carries both
            // (CategoryShops.toShopRow). shop_id is untouched.
            shop_name: shop?.shop_name || shop?.name || it.shop_name || '',
            shop_image: shop?.shop_image || it.shop_image || '',
          })),
        );
      })
      .catch(e => {
        console.log('[ShopItems] getItemsList error:', e.message);
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
    // `shop` is read above for its name/image. Its identity is the parent's
    // selectedShop state, which only changes when a different shop is tapped —
    // and tableName/shopId change with it, so this adds no extra fetch.
  }, [visible, tableName, shopId, categoryName, refreshKey, shop]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Chip labels: "All" + the distinct filter names for this shop. Filters the
  // dashboard assigned to the shop come first; any other filter its items are
  // actually tagged with (filter_one) is added too, so a filter never goes
  // missing just because it was not linked to the shop in shop_filter_list_t.
  const chips = useMemo(() => {
    const names = [];
    const seen = new Set();
    const addName = raw => {
      const name = (raw || '').toString().trim();
      const k = name.toLowerCase();
      if (name && !seen.has(k)) {
        seen.add(k);
        names.push(name);
      }
    };
    // The subcategory's full admin filter list first (all grocery filters, ...).
    mainFilters.forEach(f => addName(f.filter_name));
    (filters || []).forEach(f => addName(f.filter_name));
    (items || []).forEach(it => addName(it.filterOne));
    return ['All', ...names];
  }, [filters, items, mainFilters]);

  const shownItems = useMemo(() => {
    const list = items || [];
    if (activeFilter === 'All') return list;
    return list.filter(it => filterMatches(it.filterOne, activeFilter));
  }, [items, activeFilter]);

  const qtyOf = id => (cart[id] ? cart[id].qty : 0);
  const entries = Object.values(cart);
  const count = entries.reduce((s, e) => s + e.qty, 0);
  const total = entries.reduce((s, e) => s + e.qty * e.item.price, 0);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="#8fccdb" barStyle="dark-content" />

        {/* Header */}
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
            <Text style={styles.headerTitle}>
              {shop?.name || 'Shop'}
            </Text>
            <TouchableOpacity style={styles.headerHeart} activeOpacity={0.7}>
              <Image source={heartIcon} style={styles.headerHeartIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Filter chips (below the header) — only when the shop has filters */}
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

        {/* Items grid */}
        {items == null ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={TEAL} />
          </View>
        ) : (
          <ScrollView
            style={styles.grid}
            contentContainerStyle={styles.gridContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          >
            <View style={styles.gridWrap}>
              {shownItems.map(item => (
                <ItemCard
                  key={item.id}
                  item={item}
                  qty={qtyOf(item.id)}
                  onAdd={onAdd}
                  onDec={onDec}
                  cartEnabled={cartEnabled}
                  source={{ table_name: tableName, shop_id: shopId }}
                />
              ))}
            </View>
            {shownItems.length === 0 && (
              <Text style={styles.emptyText}>
                {items.length === 0
                  ? 'No items available in this shop.'
                  : 'No items match this filter.'}
              </Text>
            )}
          </ScrollView>
        )}

        {/* Cart (only when wired up) */}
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
            />
          </>
        )}
      </View>
    </Modal>
  );
};

export default ShopItems;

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

  // ---- Filter chips ----
  filterBar: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF3F5',
    backgroundColor: '#FFFFFF',
  },
  filterRow: {
    paddingHorizontal: wp('4%'),
    paddingVertical: 10,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#CFE6EE',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginRight: 10,
    backgroundColor: '#F4FBFD',
  },
  chipActive: {
    backgroundColor: TEAL,
    borderColor: TEAL,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4A6771',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },

  // ---- Grid ----
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: wp('2.5%'),
    paddingTop: 10,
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
    width: '100%',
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
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingStar: {
    fontSize: 11,
    color: GREEN,
    marginRight: 2,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: GREEN,
  },
  addOnImage: {
    position: 'absolute',
    right: 6,
    bottom: 6,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
  },
  addBtnText: {
    fontSize: 12,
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
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  qtySign: {
    fontSize: 13,
    fontWeight: '700',
    color: GREEN,
  },
  qtyValue: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
  },
  cardName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 7,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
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
  sizePill: {
    borderWidth: 1,
    borderColor: '#D9DDE2',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 6,
  },
  sizeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#555555',
  },
});
