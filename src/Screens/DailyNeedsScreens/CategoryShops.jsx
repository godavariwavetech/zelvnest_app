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
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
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
const toShopRow = s => ({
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
  // Search query for filtering shops
  const [searchQuery, setSearchQuery] = useState('');
  // Shop items for search (loaded from API when needed)
  const [shopItems, setShopItems] = useState({});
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

  const shops = apiShops || [];

  // Open the tapped shop's items; also notify the parent if it wants to know.
  const openShop = shop => {
    setSelectedShop(shop);
    onSelectShop && onSelectShop(shop);
  };

  // Only the filters that apply to the tapped shop (its id is in the filter's
  // GROUP_CONCAT shop id list).
  const shopFilters = selectedShop
    ? filters.filter(f => f.shopIds.includes(String(selectedShop.shop_id)))
    : [];

  // Search through shops and their items
  const filteredShops = useMemo(() => {
    if (!searchQuery.trim() || !shops.length) {
      return shops;
    }

    const query = searchQuery.toLowerCase().trim();
    const filtered = [];

    // First, filter shops by name/area
    const matchingShops = shops.filter(shop => {
      const shopName = (shop.name || '').toLowerCase();
      const shopArea = (shop.area || '').toLowerCase();
      return shopName.includes(query) || shopArea.includes(query);
    });

    // Add shops that match by name/area
    filtered.push(...matchingShops);

    // Then, check if any items in shops match the query
    // For now, we'll just include shops that were already matched by name/area
    // A full implementation would load all shop items and search through them
    // but that's expensive, so we keep it simple to shop name/area search

    return filtered.length > 0 ? filtered : [];
  }, [searchQuery, shops]);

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
          {filteredShops.map((item, i) => (
            <View key={item.id}>
              <ShopRow item={item} onPress={openShop} />
              {i < filteredShops.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
          {apiShops == null && <Text style={styles.statusText}>Loading…</Text>}
          {apiShops != null && filteredShops.length === 0 && (
            <Text style={styles.statusText}>
              {searchQuery ? 'No shops found matching your search.' : 'No shops available for this category.'}
            </Text>
          )}
        </ScrollView>

        {/* Tapped shop -> open WaterTins for waterplant, MeatShopItems for meat, ShopItems for others */}
        {isWaterplant ? (
          <WaterTins
            visible={!!selectedShop}
            store={selectedShop}
            onClose={() => setSelectedShop(null)}
            onAddToCart={onAdd}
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
