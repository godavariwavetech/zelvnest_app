import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StatusBar,
  TextInput,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getShopListFull } from '../../api/catalog';
import FoodShopItems from './FoodShopItems';
import { isShopClosed } from '../../utils/availability';

const backIcon = require('../../assets/icons/back.png');
const searchIcon = require('../../assets/icons/search.png');
const filterIcon = require('../../assets/icons/Filter.png');
const vegIcon = require('../../assets/icons/veg.png');
const nonVegIcon = require('../../assets/icons/nonVeg.png');
const bestSellerIcon = require('../../assets/icons/bestSeller.png');
const starIcon = require('../../assets/icons/bestSeller.png');
const defaultRestaurantImage = require('../../assets/icons/store.png');

const ORANGE = '#EC7A1C';
const GREEN = '#2E8B4A';
const FOOD_CATEGORY_ID = 1;
const LOCATION_ID = 1;

const SubCategoryCard = ({ item, isSelected, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.uri && !imgError ? { uri: item.uri } : null;

  return (
    <TouchableOpacity
      style={[styles.subCatCard, isSelected && styles.subCatCardActive]}
      activeOpacity={0.75}
      onPress={onPress}
    >
      {source && (
        <View style={styles.subCatImageWrap}>
          <Image
            source={source}
            style={styles.subCatImage}
            resizeMode="contain"
            onError={() => setImgError(true)}
          />
        </View>
      )}
      <Text style={[styles.subCatLabel, isSelected && styles.subCatLabelActive]} numberOfLines={1}>
        {item.label}
      </Text>
    </TouchableOpacity>
  );
};

const RestaurantCard = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const isClosed = isShopClosed(item);
  
  // Safely get numeric values
  const rating = item.shop_rating ? Number(item.shop_rating).toFixed(1) : '4.5';
  const distance = item.distance ? Number(item.distance).toFixed(1) : '3.0';

  return (
    <TouchableOpacity 
      style={[styles.shopRow, isClosed && styles.shopRowMuted]} 
      activeOpacity={0.85}
      onPress={() => onPress && onPress(item)}
      disabled={isClosed}
    >
      <View style={[styles.shopImage, isClosed && styles.shopImageMuted]}>
        {!imgError && item.shop_image ? (
          <Image
            source={typeof item.shop_image === 'string' ? { uri: item.shop_image } : item.shop_image}
            style={[styles.shopImageInner, isClosed && styles.shopImageInnerMuted]}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Image source={defaultRestaurantImage} style={[styles.shopImageInner, isClosed && styles.shopImageInnerMuted]} resizeMode="cover" />
        )}
      </View>
      <View style={styles.shopInfo}>
        <View style={styles.shopNameContainer}>
          <Text style={[styles.shopName, isClosed && styles.shopNameMuted]} numberOfLines={1}>
            {item.shop_name}
          </Text>
          {isClosed && (
            <Text style={styles.shopClosedBadge}>Currently Closed</Text>
          )}
        </View>
        <Text style={[styles.shopCuisine, isClosed && styles.shopCuisineMuted]} numberOfLines={1}>
          {item.shop_description || 'Restaurant'}
        </Text>
        <View style={styles.shopMetaRow}>
          <Text style={[styles.shopRating, isClosed && styles.shopRatingMuted]}>★ {rating}</Text>
          <Text style={[styles.shopMeta, isClosed && styles.shopMetaMuted]}>
            {' '}
            ({item.rating_count || '6k+'}) • {item.delivery_time || '20–30 mins'}
          </Text>
        </View>
        <Text style={[styles.shopLocation, isClosed && styles.shopLocationMuted]}>
          {item.area || 'Locality'} • {distance} km
        </Text>
      </View>
      <Text style={[styles.shopMore, isClosed && styles.shopMoreMuted]}>⋮</Text>
    </TouchableOpacity>
  );
};

const RestaurantsList = ({ route, navigation, onSelectShop, customer, location, onNavigateToOrders }) => {
  const insets = useSafeAreaInsets();
  const bannerData = route?.params?.banner || {};
  const bannerTitle = bannerData.banner_name || 'Restaurants';
  const isCategory = bannerData.isCategory || false;
  const categoryShopIds = bannerData.shop_id || null;

  const [subCategories, setSubCategories] = useState([]);
  const [shops, setShops] = useState([]);
  const [filteredShops, setFilteredShops] = useState([]);
  const [selectedSubCategory, setSelectedSubCategory] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedShop, setSelectedShop] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load shops and categories from single API call
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      try {
        // Load shops and filters (categories) from single API call
        const { shops: allShops, filters: allFilters } = await getShopListFull({
          shopIds: 0,
          categoryId: FOOD_CATEGORY_ID,
          locationId: LOCATION_ID,
        });

        if (!cancelled) {
          // If this is from a category (Explore Categories), filter shops and categories
          let shopsToDisplay = allShops;
          let categoriesToDisplay = allFilters;

          if (isCategory && categoryShopIds) {
            // Convert categoryShopIds to array if it's a string
            const categoryShopIdArray = Array.isArray(categoryShopIds)
              ? categoryShopIds.map(String)
              : String(categoryShopIds).split(',').map(id => id.trim());

            console.log('[RestaurantsList] Category mode - filtering by shop IDs:', categoryShopIdArray);

            // Filter shops: only show shops whose shop_id matches categoryShopIds
            shopsToDisplay = allShops.filter(shop =>
              categoryShopIdArray.includes(String(shop.shop_id))
            );

            // Filter categories: only show filters whose GROUP_CONCAT(shop_id) matches categoryShopIds
            categoriesToDisplay = allFilters.filter(filter => {
              if (!filter.shopIds || filter.shopIds.length === 0) return false;
              // Check if any of the filter's shop IDs match the category shop IDs
              return filter.shopIds.some(filterId =>
                categoryShopIdArray.includes(String(filterId))
              );
            });
          }

          setShops(shopsToDisplay);
          setFilteredShops(shopsToDisplay);

          // Use filters as categories for the subcategory list
          // Map filters to category format, preserving shopIds
          const categories = categoriesToDisplay.map(filter => ({
            sub_category_id: filter.filter_id,
            sub_category_name: filter.filter_name,
            shopIds: filter.shopIds, // Keep the shop IDs array from the filter
          }));

          setSubCategories(categories);
          // Set first category as selected
          setSelectedSubCategory(previous =>
            categories.find(category => category.sub_category_id === previous?.sub_category_id) || categories[0] || null
          );
        }
      } catch (e) {
        console.log('[RestaurantsList] Error loading data:', e.message);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [isCategory, categoryShopIds, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Get shops for the selected category
  const getCategoryShops = () => {
    if (!selectedSubCategory || !selectedSubCategory.shopIds || selectedSubCategory.shopIds.length === 0) {
      return shops;
    }
    const categoryShopIds = selectedSubCategory.shopIds;
    return shops.filter(shop => categoryShopIds.includes(String(shop.shop_id)));
  };

  // Filter shops based on search text and selected category
  useEffect(() => {
    const categoryShops = getCategoryShops();
    
    if (!searchText.trim()) {
      setFilteredShops(categoryShops);
    } else {
      const filtered = categoryShops.filter(
        shop =>
          shop.shop_name?.toLowerCase().includes(searchText.toLowerCase()) ||
          shop.shop_description?.toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredShops(filtered);
    }
  }, [searchText, shops, selectedSubCategory]);

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* Header */}
      <LinearGradient
        colors={['#F07B2E', '#EC7A1C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={[styles.headerContent, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity activeOpacity={0.7} onPress={() => navigation?.goBack()}>
            <Image source={backIcon} style={styles.backIcon} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{bannerTitle}</Text>
          <TouchableOpacity style={styles.heartBtn} activeOpacity={0.7}>
            <Text style={styles.heartIcon}>♡</Text>
          </TouchableOpacity>
        </View>

        {/* Search and Filter Bar */}
        <View style={styles.searchBar}>
          <View style={styles.searchInputWrap}>
            <Image source={searchIcon} style={styles.searchIconImg} resizeMode="contain" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search here"
              placeholderTextColor="#CCCCCC"
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>
          <TouchableOpacity style={styles.filterBtn} activeOpacity={0.7}>
            <Image source={filterIcon} style={styles.filterIconImg} resizeMode="contain" />
            <Text style={styles.filterBtnText}>Filter</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Filter Chips */}
        <View style={styles.filterChipsRow}>
          <TouchableOpacity style={styles.filterChip} activeOpacity={0.8}>
            <Image source={filterIcon} style={styles.chipIcon} resizeMode="contain" />
            <Text style={styles.chipText}>Filter ▾</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterChip} activeOpacity={0.8}>
            <Image source={vegIcon} style={styles.chipIcon} resizeMode="contain" />
            <Text style={styles.chipText}>Veg</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterChip} activeOpacity={0.8}>
            <Image source={nonVegIcon} style={styles.chipIcon} resizeMode="contain" />
            <Text style={styles.chipText}>Non-Veg</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterChip} activeOpacity={0.8}>
            <Image source={bestSellerIcon} style={styles.chipIcon} resizeMode="contain" />
            <Text style={styles.chipText}>Best Seller</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterChip} activeOpacity={0.8}>
            <Image source={starIcon} style={styles.chipIcon} resizeMode="contain" />
            <Text style={styles.chipText}>★</Text>
          </TouchableOpacity>
        </View>

        {/* Subcategories Scroll */}
        <Text style={styles.subCategoryTitle}>Categories</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subCategoryRow}
        >
          {subCategories.map((cat, index) => (
            <SubCategoryCard
              key={`${cat.sub_category_id}-${index}`}
              item={{
                id: cat.sub_category_id,
                label: cat.sub_category_name,
                uri: cat.sub_category_image,
              }}
              isSelected={selectedSubCategory?.sub_category_id === cat.sub_category_id}
              onPress={() => setSelectedSubCategory(cat)}
            />
          ))}
        </ScrollView>

        {/* Restaurants List */}
        <Text style={styles.restaurantsTitle}>Restaurants</Text>
        <View style={styles.shopList}>
          {filteredShops.length > 0 ? (
            filteredShops.map(item => (
              <RestaurantCard
                key={item.shop_id}
                item={item}
                onPress={(shop) => {
                  setSelectedShop(shop);
                  onSelectShop && onSelectShop(shop);
                }}
              />
            ))
          ) : (
            <Text style={styles.emptyText}>No restaurants found</Text>
          )}
        </View>
      </ScrollView>

      {/* FoodShopItems Modal - opened when a shop is selected */}
      {selectedShop && !onSelectShop && (
        <FoodShopItems
          shop={selectedShop}
          onClose={() => setSelectedShop(null)}
          customer={customer}
          location={location}
          onNavigateToOrders={onNavigateToOrders}
        />
      )}
    </View>
  );
};

export default RestaurantsList;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Header ----
  header: {
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('2%'),
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 0,
    marginBottom: hp('1.5%'),
  },
  backIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    flex: 1,
    marginLeft: 12,
  },
  heartBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('10%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartIcon: {
    fontSize: 28,
    color: '#EC7A1C',
  },

  // ---- Search Bar ----
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1%'),
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: hp('5%'),
    marginRight: 10,
  },
  searchIconImg: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#FFFFFF',
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: hp('1.2%'),
  },
  filterIconImg: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#FFFFFF',
    marginRight: 6,
  },
  filterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // ---- Scroll ----
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('1.5%'),
    paddingBottom: hp('2%'),
  },

  // ---- Filter Chips ----
  filterChipsRow: {
    flexDirection: 'row',
    marginBottom: hp('2%'),
    paddingHorizontal: 0,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    backgroundColor: '#FFFFFF',
  },
  chipIcon: {
    width: wp('3.5%'),
    height: wp('3.5%'),
    marginRight: 4,
    tintColor: '#888888',
  },
  chipText: {
    fontSize: 12,
    color: '#444444',
    fontWeight: '600',
  },

  // ---- Subcategory ----
  subCategoryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: hp('1%'),
  },
  subCategoryRow: {
    paddingHorizontal: 0,
    marginBottom: hp('2%'),
  },
  subCatCard: {
    alignItems: 'center',
    width: wp('25%'),
    marginRight: wp('3%'),
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#F9F9F9',
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  subCatCardActive: {
    backgroundColor: '#FFF3E0',
    // borderColor: '#ORANGE',
    borderWidth: 1,
    borderColor: '#fca165ff'
  },
  subCatImageWrap: {
    width: '100%',
    height: wp('18%'),
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FBE6CF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  subCatImage: {
    width: '100%',
    height: '100%',
  },
  subCatLabel: {
    fontSize: 11,
    color: '#666666',
    marginTop: 6,
    fontWeight: '500',
    textAlign: 'center',
  },
  subCatLabelActive: {
    color: '#EC7A1C',
    fontWeight: '700',
  },

  // ---- Restaurants List ----
  restaurantsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: hp('1.5%'),
  },
  shopList: {
    paddingHorizontal: 0,
  },
  shopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
  },
  shopImage: {
    width: wp('28%'),
    height: wp('24%'),
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
  },
  shopImageInner: {
    width: '100%',
    height: '100%',
  },
  shopInfo: {
    flex: 1,
    marginLeft: 12,
  },
  shopName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  shopCuisine: {
    fontSize: 11,
    color: '#888888',
    marginTop: 2,
  },
  shopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  shopRating: {
    fontSize: 11,
    fontWeight: '700',
    color: GREEN,
  },
  shopMeta: {
    fontSize: 11,
    color: '#666666',
  },
  shopLocation: {
    fontSize: 11,
    color: '#999999',
    marginTop: 3,
  },
  shopMore: {
    fontSize: 16,
    color: '#BBBBBB',
    paddingHorizontal: 6,
  },

  emptyText: {
    textAlign: 'center',
    color: '#888888',
    fontSize: 14,
    marginTop: hp('3%'),
  },
  shopNameContainer: {
    flexDirection: 'column',
  },
  shopRowMuted: {
    opacity: 0.6,
  },
  shopImageMuted: {
    opacity: 0.5,
  },
  shopImageInnerMuted: {
    opacity: 0.7,
  },
  shopNameMuted: {
    color: '#999999',
  },
  shopClosedBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E74C3C',
    marginTop: 3,
  },
  shopCuisineMuted: {
    color: '#CCCCCC',
  },
  shopRatingMuted: {
    color: '#CCCCCC',
  },
  shopMetaMuted: {
    color: '#CCCCCC',
  },
  shopLocationMuted: {
    color: '#CCCCCC',
  },
  shopMoreMuted: {
    color: '#CCCCCC',
  },
});
