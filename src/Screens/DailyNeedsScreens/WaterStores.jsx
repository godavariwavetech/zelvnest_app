import React, { useState, useEffect } from 'react';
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

import WaterTins from './WaterTins';
import DailyNeedsCart from './DailyNeedsCart';
import { getShopList } from '../../api/catalog';
import { isShopClosed } from '../../utils/availability';

const backIcon = require('../../assets/icons/back.png');
const heartIcon = require('../../assets/icons/heart.png');
const filterIcon = require('../../assets/icons/Filter.png');
const searchIconImg = require('../../assets/icons/search.png');
const waterStoreImg = require('../../assets/waterStoreImg.png');

const waterStoreImg1 = require('../../assets/waterStore1.png');
const waterStoreImg2 = require('../../assets/waterStore2.png');
const waterStoreImg3 = require('../../assets/waterStore3.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

const STORES = [
  { id: 'w1', name: 'Aura Fresh water Plant', rating: 4.5, reviews: '6k+', time: '20-30 mins', area: 'Tilak Road', distance: '3.0 km', image: waterStoreImg1, tint: '#EAF6FB' },
  { id: 'w2', name: 'Crystal Ormer', rating: 4.5, reviews: '6k+', time: '20-30 mins', area: 'Tilak Road', distance: '3.0 km', image: waterStoreImg2, tint: '#EAF6FB' },
  { id: 'w3', name: 'Pure water plant', rating: 4.5, reviews: '6k+', time: '20-30 mins', area: 'Tilak Road', distance: '3.0 km', image: waterStoreImg3, tint: '#EAF6FB' },
];

// Map a backend shop (shop_list_t) to the StoreRow shape. rating must be a
// number (row calls .toFixed). Keeps shop_items_tb_nm/shop_id for the items step.
const toStoreRow = s => ({
  id: s.shop_id,
  name: s.shop_name || '',
  rating: Number(s.shop_rating) || 4,
  reviews: '',
  time: '',
  area: s.shop_address || '',
  distance: s.distance != null ? `${Number(s.distance).toFixed(1)} km` : '',
  image: s.shop_image ? { uri: s.shop_image } : waterStoreImg1,
  tint: '#EAF6FB',
  shop_items_tb_nm: s.shop_items_tb_nm,
  shop_id: s.shop_id,
  shop_active_status: s.shop_active_status,
});

const StoreRow = ({ item, onPress }) => {
  const isClosed = isShopClosed(item);
  
  return (
    <TouchableOpacity 
      style={[styles.row, isClosed && styles.rowMuted]} 
      activeOpacity={0.85} 
      onPress={() => onPress && onPress(item)}
      disabled={isClosed}
    >
      <View style={[styles.thumb, { backgroundColor: item.tint }, isClosed && styles.thumbMuted]}>
        <Image 
          source={item.image} 
          style={[styles.thumbImg, isClosed && styles.thumbImgMuted]} 
          resizeMode="contain" 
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
            {item.rating.toFixed(1)} ({item.reviews})
          </Text>
          <Text style={[styles.dot, isClosed && styles.dotMuted]}>•</Text>
          <Text style={[styles.metaText, isClosed && styles.metaTextMuted]}>{item.time}</Text>
        </View>

        <Text style={[styles.locationText, isClosed && styles.locationTextMuted]}>
          {item.area}  •  {item.distance}
        </Text>
      </View>

      <TouchableOpacity style={styles.kebabBtn} activeOpacity={0.7}>
        <Text style={[styles.kebab, isClosed && styles.kebabMuted]}>⋮</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

const WaterStores = ({
  visible,
  onClose,
  title = 'Water Store',
  shopIds,
  categoryId,
  onSelectStore,
  cart = {},
  onAdd,
  onDec,
  onRemove,
  onClear,
}) => {
  const insets = useSafeAreaInsets();

  // Tapping a store opens its water-tins detail screen.
  const [selectedStore, setSelectedStore] = useState(null);
  // Opens the DailyNeedsCart once a water tin is added.
  const [cartOpen, setCartOpen] = useState(false);
  // Shops fetched from the backend (null = not loaded yet).
  const [apiStores, setApiStores] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    if (!shopIds) { setApiStores([]); setRefreshing(false); return; }
    getShopList({ shopIds, categoryId })
      .then(list => {
        if (!cancelled) setApiStores(list.map(toStoreRow));
      })
      .catch(e => {
        console.log('[WaterStores] getShopList error:', e.message);
        if (!cancelled) setApiStores([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, shopIds, categoryId, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Prefer backend shops once loaded; fall back to static demo data otherwise.
  const stores = apiStores != null ? apiStores : STORES;

  const entries = Object.values(cart);

  const handleSelectStore = store => {
    setSelectedStore(store);
    onSelectStore && onSelectStore(store);
  };

  // Add the selected water tin, then open the cart. If the cart already holds
  // non-water items, confirm clearing it first (water can't mix with groceries).
  const handleAddToCart = waterItem => {
    const proceedToCart = () => {
      setSelectedStore(null);
      setCartOpen(true);
    };

    const addAndGo = (clearFirst = false) => {
      if (clearFirst) onClear && onClear();
      onAdd && onAdd(waterItem);
      proceedToCart();
    };

    const hasNonWater = entries.some(e => (e.item.category || '') !== 'Water');

    if (hasNonWater) {
      Alert.alert(
        'Clear cart?',
        'Your cart has other category items. Do you want to clear the cart and add this water tin?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'OK', onPress: () => addAndGo(true) },
        ],
      );
    } else {
      addAndGo(false);
    }
  };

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
            <TouchableOpacity style={styles.headerHeart} activeOpacity={0.7}>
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
                placeholderTextColor="#9AA5A9"
              />
            </View>
            <TouchableOpacity style={styles.filterBtn} activeOpacity={0.8}>
              <Image source={filterIcon} style={styles.filterIcon} resizeMode="contain" />
              <Text style={styles.filterText}>Filter</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Store list */}
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {stores.map((item, i) => (
            <View key={item.id}>
              <StoreRow item={item} onPress={handleSelectStore} />
              {i < stores.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
          {apiStores != null && apiStores.length === 0 && (
            <Text style={styles.emptyText}>No stores available for this category.</Text>
          )}
        </ScrollView>

        {/* Water tins for the tapped store */}
        <WaterTins
          visible={!!selectedStore}
          store={selectedStore}
          onClose={() => setSelectedStore(null)}
          onAddToCart={handleAddToCart}
        />

        {/* Cart */}
        <DailyNeedsCart
          visible={cartOpen}
          onClose={() => setCartOpen(false)}
          entries={entries}
          onInc={onAdd}
          onDec={onDec}
          onRemove={onRemove}
        />
      </View>
    </Modal>
  );
};

export default WaterStores;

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

  // ---- Store list ----
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: 10,
    paddingBottom: hp('6%'),
  },
  emptyText: {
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbImg: {
    width: wp('36%'),
    height: wp('24%'),
    objectFit: 'cover',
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
  dot: {
    fontSize: 12,
    color: '#9A9A9A',
    marginHorizontal: 6,
  },
  metaText: {
    fontSize: 12.5,
    color: '#555555',
    fontWeight: '600',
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
  dotMuted: {
    color: '#CCCCCC',
  },
  metaTextMuted: {
    color: '#CCCCCC',
  },
  locationTextMuted: {
    color: '#CCCCCC',
  },
  kebabMuted: {
    color: '#CCCCCC',
  },
});
