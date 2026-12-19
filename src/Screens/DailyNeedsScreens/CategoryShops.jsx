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
  Alert,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getShopListFull, getItemsList } from '../../api/catalog';
import ShopItems from './ShopItems';
import MeatShopItems from './MeatShopItems';
import WaterTins from './WaterTins';

import { isShopClosed } from '../../utils/availability';

import DailyNeedsCart from './DailyNeedsCart';


const backIcon = require('../../assets/icons/back.png');
const heartIcon = require('../../assets/icons/heart.png');
const filterIcon = require('../../assets/icons/Filter.png');
const searchIconImg = require('../../assets/icons/search.png');
const shopPlaceholder = require('../../assets/categoryImages/groceries.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

// Map a backend shop (shop_list_t) to the row shape this screen renders.
// rating must be a number (row calls .toFixed).
// Include full backend shop object (shop) for enrichment in downstream components
export const toShopRow = s => ({
  id: s.shop_id,
  name: s.shop_name || '',
  rating: Number(s.shop_rating) || 4,
  area: s.shop_address || '',
  distance: s.distance != null ? `${Number(s.distance).toFixed(1)} km` : '',
  image: s.shop_image ? { uri: s.shop_image } : shopPlaceholder,
  shop_items_tb_nm: s.shop_items_tb_nm,
  shop_id: s.shop_id,
  shop_active_status: s.shop_active_status,
  // Add top-level shop properties for enrichment (matching FoodShopItems pattern)
  shop_name: s.shop_name || '',
  shop_image: s.shop_image || '',
  shop_address: s.shop_address || '',
  shop_rating: s.shop_rating || 4,
  // Include full backend shop object for enrichment
  shop: s,
});

const ShopRow = ({ item, onPress }) => {
  const isClosed = isShopClosed(item);
  
  return (
    <TouchableOpacity 
      style={[styles.row, isClosed && styles.rowMuted]} 
      activeOpacity={0.85} 
      onPress={() => onPress && onPress(item)}
      disabled={isClosed}
    >
      <View style={[styles.thumb, isClosed && styles.thumbMuted]}>
        <Image 
          source={item.image} 
          style={[styles.thumbImg, isClosed && styles.thumbImgMuted]} 
          resizeMode="cover" 
        />
      </View>

      <View style={styles.info}>
        <View style={styles.nameContainer}>
          <Text style={[styles.name, isClosed && styles.nameMuted]}>
            {item.name}
          </Text>
          {isClosed && (
            <Text style={styles.closedBadge}>Currently Closed</Text>
          )}
        </View>

        <View style={styles.metaRow}>
          <Text style={[styles.ratingStar, isClosed && styles.ratingStarMuted]}>★</Text>
          <Text style={[styles.ratingText, isClosed && styles.ratingTextMuted]}>
            {item.rating.toFixed(1)}
          </Text>
        </View>

        <Text style={[styles.locationText, isClosed && styles.locationTextMuted]}>
          {item.area}
          {item.distance ? `  •  ${item.distance}` : ''}
        </Text>
      </View>

      <View style={styles.kebabBtn}>
        <Text style={[styles.kebab, isClosed && styles.kebabMuted]}>⋮</Text>
      </View>
    </TouchableOpacity>
  );
};

// Generic shops listing for a tapped Explore Category. Shows shops from
// shop_list_t that belong to this subcategory only — via its shop_id list
// (GROUP_CONCAT from shop_subcategory_list_t) scoped to the subcategory's
// category_id. getshoplist re-filters those ids by location + distance.
const CategoryShops = ({
  visible,
  onClose,
  title = 'Shops',
  shopIds,
  categoryId,
  locationId,
  onSelectShop,
  cart,
  onAdd,
  onDec,
  onRemove,
  customer,
  location,
  // Navigation callback to open the Wishlist screen
  onNavigateToWishlist,
}) => {
  const insets = useSafeAreaInsets();
  // Shops fetched from the backend (null = still loading).
  const [apiShops, setApiShops] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Filter rows for this category (from getshoplist's 2nd result set).
  const [filters, setFilters] = useState([]);
  // Tapped shop -> opens its items screen (null = none open).
  const [selectedShop, setSelectedShop] = useState(null);
  // Water tins check out through the shared Daily Needs cart. ShopItems and
  // MeatShopItems each render their own; the water route (WaterTins) had none,
  // so an Instant add landed in the cart with no way to see or place it.
  const [cartOpen, setCartOpen] = useState(false);
  // Search query for filtering shops
  const [searchQuery, setSearchQuery] = useState('');
  // Items of this listing's shops, keyed by shop_items_tb_nm. Populated lazily
  // the first time a search runs, and reused for every keystroke after that.
  const [shopItems, setShopItems] = useState({});
  const [itemsLoading, setItemsLoading] = useState(false);
  // Check if this is a meat category
  const isWaterplant = (title || '').toLowerCase().includes('water');
  const isMeat = (title || '').toLowerCase().includes('meat');

  useEffect(() => {
    if (visible) setSearchQuery('');
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setApiShops(null);
    setFilters([]);
    // No shop ids map to this subcategory -> nothing to show.
    if (!shopIds) {
      setApiShops([]);
      setRefreshing(false);
      return;
    }
    console.log('[CategoryShops] fetch shops for "%s" shopIds=%s categoryId=%s', title, shopIds, categoryId);
    getShopListFull({ shopIds, categoryId, ...(locationId ? { locationId } : {}) })
      .then(({ shops: list, filters: flt }) => {
        console.log('[CategoryShops] loaded %d shop(s), %d filter(s) for "%s"', list.length, flt.length, title);
        if (cancelled) return;
        setApiShops(list.map(toShopRow));
        setFilters(flt);
      })
      .catch(e => {
        console.log('[CategoryShops] getShopList error:', e.message);
        if (!cancelled) setApiShops([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, shopIds, categoryId, locationId, title, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Memoised so its identity is stable across renders. `apiShops || []` built a
  // fresh array every render, which re-ran every memo and effect keyed on it —
  // including the item-search fetch below, on every single render.
  const shops = useMemo(() => apiShops || [], [apiShops]);

  // Open the tapped shop's items; also notify the parent if it wants to know.
  const openShop = shop => {
    setSelectedShop(shop);
    onSelectShop && onSelectShop(shop);
  };

  // Cart lines, in the shape DailyNeedsCart expects (same derivation ShopItems
  // and MeatShopItems use off the shared grocery cart).
  const cartEntries = Object.values(cart || {});

  // Instant water delivery: WaterTins hands the chosen tin over here. `onAdd`
  // (GroceryHomeScreen's guardedAdd) owns the "cart has other items -> clear?"
  // confirmation, so it is reused as-is rather than duplicated — it reports the
  // outcome through the third argument, and stays silent if the customer
  // cancels the prompt (cart untouched, nothing opened). Mirrors
  // WaterStores.handleAddToCart: close the tins sheet, then open the cart.
  const handleWaterAddToCart = waterItem => {
    if (typeof onAdd !== 'function') {
      Alert.alert('Could not add to cart', 'The cart is unavailable on this screen. Please go back and try again.');
      return;
    }
    onAdd(waterItem, undefined, added => {
      if (!added) {
        Alert.alert(
          'Could not add to cart',
          'This water tin could not be added to your cart. It may no longer be available — please refresh and try again.',
        );
        return;
      }
      setSelectedShop(null);
      setCartOpen(true);
    });
  };

  // Only the filters that apply to the tapped shop (its id is in the filter's
  // GROUP_CONCAT shop id list).
  const shopFilters = selectedShop
    ? filters.filter(f => f.shopIds.includes(String(selectedShop.shop_id)))
    : [];

  const query = searchQuery.toLowerCase().trim();
  // Below 2 characters the item fetch isn't worth making; shop name/area
  // matching still applies from the first character.
  const itemSearchActive = query.length >= 2;

  // The item tables behind this listing. Shops in one subcategory normally share
  // a single shop_items_tb_nm, so this is almost always one table — and
  // /getitemslist with shop_id 0 returns every shop's rows from it in ONE call
  // (see getitemslistMdl's "all shops" sentinel).
  const itemTables = useMemo(
    () => [...new Set(shops.map(s => s.shop_items_tb_nm).filter(Boolean))],
    [shops],
  );

  // Items are fetched lazily on the first search, not on open: the listing
  // itself doesn't need them, and loading every shop's catalogue up front would
  // slow down simply browsing shops.
  useEffect(() => {
    if (!visible || !itemSearchActive || !itemTables.length) return undefined;
    const missing = itemTables.filter(t => !shopItems[t]);
    if (!missing.length) return undefined;

    let cancelled = false;
    setItemsLoading(true);
    Promise.all(
      missing.map(table =>
        getItemsList(table, 0)
          .then(list => ({ table, list: Array.isArray(list) ? list : [] }))
          .catch(e => {
            console.log('[CategoryShops] item search load error for %s: %s', table, e.message);
            return { table, list: [] };
          }),
      ),
    )
      .then(results => {
        if (cancelled) return;
        setShopItems(prev => {
          const next = { ...prev };
          results.forEach(r => {
            next[r.table] = r.list;
          });
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setItemsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, itemSearchActive, itemTables, shopItems]);

  // Items in THIS listing's shops whose name matches the query, expanded to one
  // entry per (item, shop) pair. getitemslistCtrl groups rows by item_name, and
  // with shop_id 0 a single group can span several shops — so the shop comes
  // from each variant, not from the group.
  const matchingItems = useMemo(() => {
    if (!itemSearchActive || !shops.length) return [];
    const shopById = new Map(shops.map(s => [String(s.shop_id), s]));
    const out = [];
    const seen = new Set();

    itemTables.forEach(table => {
      (shopItems[table] || []).forEach(group => {
        const name = String(group.item_name || '');
        if (!name.toLowerCase().includes(query)) return;
        const variants = Array.isArray(group.quantities) && group.quantities.length
          ? group.quantities
          : [{ id: null, shop_id: group.shop_id }];
        variants.forEach(v => {
          const sid = String(v.shop_id ?? group.shop_id ?? '');
          const shop = shopById.get(sid);
          // Only shops that are actually in this listing.
          if (!shop) return;
          const key = `${table}-${sid}-${name}`;
          if (seen.has(key)) return;
          seen.add(key);
          out.push({
            key,
            name,
            image: group.item_image || '',
            measurement: v.measurement_type || '',
            price: parseInt(v.selling_price, 10) || 0,
            shop,
          });
        });
      });
    });
    return out;
  }, [itemSearchActive, query, shopItems, itemTables, shops]);

  // Shops matching by their own name/area, PLUS the shops that carry a matching
  // item — searching "chicken" should surface the shop selling it even when the
  // shop's own name says nothing about chicken.
  const filteredShops = useMemo(() => {
    if (!query || !shops.length) return shops;

    const byName = shops.filter(shop => {
      const shopName = (shop.name || '').toLowerCase();
      const shopArea = (shop.area || '').toLowerCase();
      return shopName.includes(query) || shopArea.includes(query);
    });

    const ids = new Set(byName.map(s => String(s.shop_id)));
    const byItem = [];
    matchingItems.forEach(hit => {
      const sid = String(hit.shop.shop_id);
      if (ids.has(sid)) return;
      ids.add(sid);
      byItem.push(hit.shop);
    });

    return [...byName, ...byItem];
  }, [query, shops, matchingItems]);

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
            <Text style={styles.headerTitle} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity 
              style={styles.headerHeart} 
              activeOpacity={0.7}
              onPress={() => {
                onClose(); // Close the modal first
                // Open Wishlist screen (using profile screen system)
                if (onNavigateToWishlist) {
                  onNavigateToWishlist('wishlist');
                }
              }}
            >
              <Image source={heartIcon} style={styles.headerHeartIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Image source={searchIconImg} style={styles.searchIcon} resizeMode="contain" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search here"
                placeholderTextColor="#9AA5A9"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            <TouchableOpacity style={styles.filterBtn} activeOpacity={0.8}>
              <Image source={filterIcon} style={styles.filterIcon} resizeMode="contain" />
              <Text style={styles.filterText}>Filter</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Shop list */}
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Matching items, above the shops. The search used to cover shop
              name/area only, so an item a shop sells was unfindable here. */}
          {itemSearchActive && !!matchingItems.length && (
            <>
              <Text style={styles.searchSectionTitle}>
                Items ({matchingItems.length})
              </Text>
              {matchingItems.map(hit => (
                <TouchableOpacity
                  key={hit.key}
                  style={styles.itemHitRow}
                  activeOpacity={0.7}
                  onPress={() => openShop(hit.shop)}
                >
                  {hit.image ? (
                    <Image source={{ uri: hit.image }} style={styles.itemHitThumb} resizeMode="cover" />
                  ) : (
                    <Image source={shopPlaceholder} style={styles.itemHitThumb} resizeMode="cover" />
                  )}
                  <View style={styles.itemHitText}>
                    <Text style={styles.itemHitName} numberOfLines={1}>
                      {hit.name}
                      {!!hit.measurement && (
                        <Text style={styles.itemHitMeasure}> · {hit.measurement}</Text>
                      )}
                    </Text>
                    {/* Which shop sells it — the reason this section exists. */}
                    <Text style={styles.itemHitShop} numberOfLines={1}>
                      {hit.shop.name}
                    </Text>
                  </View>
                  {hit.price > 0 && <Text style={styles.itemHitPrice}>₹{hit.price}</Text>}
                </TouchableOpacity>
              ))}
              <Text style={styles.searchSectionTitle}>
                Shops ({filteredShops.length})
              </Text>
            </>
          )}

          {filteredShops.map((item, i) => (
            <View key={item.id}>
              <ShopRow item={item} onPress={openShop} />
              {i < filteredShops.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
          {apiShops == null && <Text style={styles.statusText}>Loading…</Text>}
          {/* Still fetching the catalogue for the first search on this listing. */}
          {apiShops != null &&
            itemSearchActive &&
            itemsLoading &&
            filteredShops.length === 0 &&
            matchingItems.length === 0 && (
              <Text style={styles.statusText}>Searching items…</Text>
            )}
          {apiShops != null &&
            !itemsLoading &&
            filteredShops.length === 0 &&
            matchingItems.length === 0 && (
              <Text style={styles.statusText}>
                {searchQuery
                  ? 'No shops or items found matching your search.'
                  : 'No shops available for this category.'}
              </Text>
            )}
        </ScrollView>

        {/* Tapped shop -> open WaterTins for waterplant, MeatShopItems for meat, ShopItems for others */}
        {isWaterplant ? (
          <WaterTins
            visible={!!selectedShop}
            store={selectedShop}
            onClose={() => setSelectedShop(null)}
            onAddToCart={handleWaterAddToCart}
            customer={customer}
          />
        ) : isMeat ? (
          <MeatShopItems
            visible={!!selectedShop}
            shop={selectedShop}
            filters={shopFilters}
            cart={cart}
            onAdd={onAdd}
            onDec={onDec}
            onRemove={onRemove}
            onClose={() => setSelectedShop(null)}
            customer={customer}
            location={location}
            categoryName={title}
          />
        ) : (
          <ShopItems
            visible={!!selectedShop}
            shop={selectedShop}
            filters={shopFilters}
            cart={cart}
            onAdd={onAdd}
            onDec={onDec}
            onRemove={onRemove}
            onClose={() => setSelectedShop(null)}
            customer={customer}
            location={location}
            categoryName={title}
          />
        )}

        {/* Checkout for the water route only. ShopItems / MeatShopItems each
            render their own DailyNeedsCart, so this must not be added for them
            or the cart would be mounted twice. Rendered outside the branch
            above so it stays up after the tins sheet closes. */}
        {isWaterplant && (
          <DailyNeedsCart
            visible={cartOpen}
            onClose={() => setCartOpen(false)}
            entries={cartEntries}
            onInc={onAdd}
            onDec={onDec}
            onRemove={onRemove}
            customer={customer}
            location={location}
            categoryId={2}
          />
        )}
      </View>
    </Modal>
  );
};

export default CategoryShops;

const styles = StyleSheet.create({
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
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: 10,
    paddingBottom: hp('6%'),
  },
  statusText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 14,
    marginTop: hp('6%'),
  },

  // ---- Item search hits (shown above the shops while searching) ----
  searchSectionTitle: {
    fontSize: wp('3.4%'),
    fontWeight: '800',
    color: '#6B7A80',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: hp('1.4%'),
    marginBottom: hp('0.8%'),
  },
  itemHitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6EEF1',
    paddingVertical: hp('1.1%'),
    paddingHorizontal: wp('3%'),
    marginBottom: hp('1%'),
  },
  itemHitThumb: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: 10,
    backgroundColor: '#F1F5F7',
  },
  itemHitText: {
    flex: 1,
    marginLeft: wp('3%'),
  },
  itemHitName: {
    fontSize: wp('3.9%'),
    fontWeight: '700',
    color: '#15323B',
    textTransform: 'capitalize',
  },
  itemHitMeasure: {
    fontWeight: '500',
    color: '#8A9AA0',
  },
  itemHitShop: {
    marginTop: 2,
    fontSize: wp('3.2%'),
    color: '#0E7C9D',
  },
  itemHitPrice: {
    fontSize: wp('4%'),
    fontWeight: '800',
    color: '#15323B',
    marginLeft: wp('2%'),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  thumb: {
    width: wp('36%'),
    height: wp('24%'),
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EAF6FB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  ratingStar: {
    fontSize: 12,
    color: GREEN,
    marginRight: 3,
  },
  ratingText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#333333',
  },
  locationText: {
    fontSize: 12,
    color: '#9A9A9A',
    marginTop: 4,
  },
  kebabBtn: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('8%') / 2,
    borderWidth: 1,
    borderColor: '#ECECEC',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  kebab: {
    fontSize: 18,
    color: '#8A8A8A',
    fontWeight: '700',
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
  },
  nameContainer: {
    flexDirection: 'column',
  },
  rowMuted: {
    opacity: 0.6,
  },
  thumbMuted: {
    opacity: 0.5,
  },
  thumbImgMuted: {
    opacity: 0.7,
  },
  nameMuted: {
    color: '#999999',
  },
  closedBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E74C3C',
    marginTop: 3,
  },
  ratingStarMuted: {
    opacity: 0.5,
  },
  ratingTextMuted: {
    color: '#CCCCCC',
  },
  locationTextMuted: {
    color: '#CCCCCC',
  },
  kebabMuted: {
    color: '#CCCCCC',
  },
});
