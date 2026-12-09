import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp
} from 'react-native-responsive-screen';

import RestaurantsList from './RestaurentsList';
import FoodShopItems from './FoodShopItems';
import { getSubCategories } from '../../api/categories';
import { getShopList } from '../../api/catalog';
import { getBanners, filterBanners } from '../../api/banners';
import { BANNER_TYPE, BANNER_CATEGORY } from '../../api/config';
import BannerCarousel from '../../components/BannerCarousel';
import AnimatedSearchInput from '../../components/AnimatedSearchInput';

const foodTreats = require('../../assets/banners/foodBanner1.jpeg');
const bakedBanner = require('../../assets/banners/foodBanner2.png');

const ORANGE = '#EC7A1C';
const GREEN = '#2E8B4A';

// "Explore Categories" source: the admin-managed master subcategory list from
// sub_category_tbl for category_id 1 = "food" (via /getgrocerysubcategories);
// location_id 1 for now. (Not shop_subcategory_list_t, which lists every distinct
// subcategory across shops and bloats the section.)
// Each subcategory carries a GROUP_CONCAT of shop ids; tapping one opens the
// shops (shop_list_t) that serve it, filtered by those ids + location + distance.
const FOOD_CATEGORY_ID = 1;
const LOCATION_ID = 1;
const foodCatFallback = require('../../assets/foodCategoryCards/restaurantCard.png');
// Fallback image for a shop (Popular Restaurants / Explore Shops) with no/broken image.
const shopFallback = require('../../assets/popularRestaurants/popularRes1.png');

// ---- Static demo data (swap `emoji`/`tint` for real `image` sources later) ----
const CATEGORIES = [
  { id: 'fc1', image: require('../../assets/foodCategoryCards/restaurantCard.png') },
  { id: 'fc2', image: require('../../assets/foodCategoryCards/sweetsCard.png') },
  { id: 'fc3', image: require('../../assets/foodCategoryCards/bakeryCard.png') },
];

const POPULAR = [
  { id: 'p1', name: 'Spice Garden', type: 'Supermarket', image: require('../../assets/popularRestaurants/popularRes1.png'), tint: '#FBE6CF', rating: 4.0, delivery: '10–20 mins', price: 249, mrp: 320 },
  { id: 'p2', name: 'Reliance Fresh', type: 'Supermarket', image: require('../../assets/popularRestaurants/popularRes2.png'), tint: '#E7F0E6', rating: 4.1, delivery: '10–20 mins', price: 199, mrp: 260 },
  { id: 'p3', name: 'Tandoori House', type: 'Restaurant', image: require('../../assets/restaurants/res1.jpg'), tint: '#F6E2DA', rating: 4.3, delivery: '15–25 mins', price: 299, mrp: 380 },
];

const SHOPS = [
  { id: 's1', name: 'Vantalakka Biriyani', cuisine: 'Street Food, Shake, Beverages', image: require('../../assets/restaurants/res1.jpg'), tint: '#F6E2DA', rating: 4.5, ratingCount: '6k+', time: '20–30 mins', place: 'Tilak Road', distance: '3.0 km', price: 320, mrp: 400 },
  { id: 's2', name: 'Vasundhara', cuisine: 'Andhra Pindi vantalu', image: require('../../assets/restaurants/res2.jpg'), tint: '#F3EAD6', rating: 4.5, ratingCount: '6k+', time: '20–30 mins', place: 'Tilak Road', distance: '3.0 km', price: 280, mrp: 350 },
  { id: 's3', name: 'Vantalakka Biriyani', cuisine: 'Street Food, Shake, Beverages', image: require('../../assets/restaurants/res3.jpg'), tint: '#FBE6CF', rating: 4.4, ratingCount: '5k+', time: '25–35 mins', place: 'Tilak Road', distance: '3.2 km', price: 300, mrp: 390 },
];

const FILTERS = [
  { label: 'Filter', icon: require('../../assets/icons/Filter.png'), dropdown: true },
  { label: 'Veg', icon: require('../../assets/icons/veg.png') },
  { label: 'Non-Veg', icon: require('../../assets/icons/nonVeg.png') },
  { label: 'Best Seller', icon: require('../../assets/icons/bestSeller.png') },
];

const SectionHeader = ({ title }) => (
  <View style={styles.sectionHeaderContainer}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.sectionDivider} />
  </View>
);

const CategoryCard = ({ item }) => (
  <TouchableOpacity style={styles.catCard} activeOpacity={0.85}>
    <Image source={item.image} style={styles.catImage} resizeMode="cover" />
  </TouchableOpacity>
);

// A food subcategory (from /getshopsubcategorylist) rendered as a tappable
// icon + label. Tapping it opens the shops that serve this subcategory.
const SubCategoryCard = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.uri && !imgError ? (typeof item.uri === 'string' ? { uri: item.uri } : item.uri) : foodCatFallback;
  return (
    <TouchableOpacity style={styles.subCatCard} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.subCatImageWrap}>
        <Image
          source={source}
          style={styles.subCatImage}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
      </View>
      <Text style={styles.subCatLabel} numberOfLines={1}>
        {item.label}
      </Text>
    </TouchableOpacity>
  );
};

const RestaurantCard = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const isClosed = String(item.shop?.shop_active_status).trim() === '1';
  // Fall back to the bundled shop image when the remote one is empty or broken.
  const source = item.image && !imgError ? item.image : shopFallback;
  return (
  <TouchableOpacity
    style={[styles.restCard, isClosed && styles.restCardMuted]}
    activeOpacity={0.9}
    onPress={() => onPress && onPress(item.shop)}
    disabled={isClosed}
  >
    <View style={[styles.restImage, { backgroundColor: item.tint }, isClosed && styles.restImageMuted]}>
      <Image
        source={source}
        style={[styles.restImageInner, isClosed && styles.restImageInnerMuted]}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      {item.specialOffer && (
        <View style={styles.offerBadge}>
          <Text style={styles.offerBadgeText}>{item.specialOffer}</Text>
        </View>
      )}
    </View>
    <View style={styles.restBody}>
      <View style={styles.restTitleRow}>
        <View style={styles.restNameContainer}>
          <Text style={[styles.restName, isClosed && styles.restNameMuted]} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        <View style={[styles.ratingPill, isClosed && styles.ratingPillMuted]}>
          <Text style={styles.ratingPillText}>{item.rating.toFixed(1)}</Text>
          <Text style={styles.ratingPillStar}>★</Text>
        </View>
      </View>
      <Text style={[styles.restType, isClosed && styles.restTypeMuted]} numberOfLines={1}>{item.type}</Text>
      {/* <Text style={[styles.restDelivery, isClosed && styles.restDeliveryMuted]}>• Delivery in {item.delivery}</Text> */}

      {isClosed && (
        <Text style={styles.restClosedBadge}>Currently Closed</Text>
      )}
      {!isClosed && (
        <Text style={styles.restOpenBadge}>Shop Open</Text>
      )}
    </View>
  </TouchableOpacity>
  );
};

const ShopRow = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const isClosed = String(item.shop?.shop_active_status).trim() === '1';
  // Fall back to the bundled shop image when the remote one is empty or broken.
  const source = item.image && !imgError ? item.image : shopFallback;
  return (
  <TouchableOpacity
    style={[styles.shopRow, isClosed && styles.shopRowMuted]}
    activeOpacity={0.85}
    onPress={() => onPress && onPress(item.shop)}
    disabled={isClosed}
  >
    <View style={[styles.shopImage, { backgroundColor: item.tint }, isClosed && styles.shopImageMuted]}>
      <Image
        source={source}
        style={[styles.shopImageInner, isClosed && styles.shopImageInnerMuted]}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      {item.specialOffer && (
        <View style={styles.shopOfferBadge}>
          <Text style={styles.shopOfferBadgeText}>{item.specialOffer}</Text>
        </View>
      )}
    </View>
    <View style={styles.shopInfo}>
      <View style={styles.shopNameContainer}>
        <Text style={[styles.shopName, isClosed && styles.shopNameMuted]} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
      <Text style={[styles.shopAddress, isClosed && styles.shopAddressMuted]} numberOfLines={1}>
        {item.place}
      </Text>
      <View style={styles.shopStatusRatingRow}>
        {isClosed && (
          <Text style={styles.shopClosedBadge}>Currently Closed</Text>
        )}
        {!isClosed && (
          <Text style={styles.shopOpenBadge}>Shop Open</Text>
        )}
        <View style={styles.shopRatingContainer}>
          <Text style={[styles.shopRating, isClosed && styles.shopRatingMuted]}>★ {item.rating}</Text>
        </View>
      </View>
    </View>
    <Text style={[styles.shopMore, isClosed && styles.shopMoreMuted]}>⋮</Text>
  </TouchableOpacity>
  );
};

// Normalize a /getshoplist row into the shape RestaurantCard expects (keeping the
// raw shop under `.shop` so a tap can open its items via FoodShopItems).
const toRestaurantCard = s => {
  const distance = s.distance != null ? `${Number(s.distance).toFixed(1)} km away` : '20–30 mins';
  return {
    id: s.shop_id,
    name: s.shop_name,
    address: s.shop_address,
    type: s.shop_address || 'Restaurant',
    specialOffer: s.special_offer_name,
    image: s.shop_image ? { uri: s.shop_image } : shopFallback,
    tint: '#FBE6CF',
    rating: Number(s.shop_rating) || 4.5,
    delivery: distance,
    shop: s,
  };
};

// Normalize a /getshoplist row into the shape ShopRow expects.
const toShopRowCard = s => {
  const distance = s.distance != null ? `${Number(s.distance).toFixed(1)} km` : '';
  return {
    id: s.shop_id,
    name: s.shop_name,
    cuisine: s.shop_address || 'Restaurant',
    specialOffer: s.special_offer_name,
    image: s.shop_image ? { uri: s.shop_image } : shopFallback,
    tint: '#FBE6CF',
    rating: (Number(s.shop_rating) || 4.5).toFixed(1),
    ratingCount: '',
    time: distance,
    place: s.shop_address || 'Locality',
    distance: '',
    shop: s,
  };
};

const FoodScreen = ({ customer, location, onNavigateToOrders }) => {  // COMMENTED: foodCart prop removed - food items now use DailyNeedsCart
  // Food subcategories fetched from the backend (empty = loading / none).
  const [subCategories, setSubCategories] = useState([]);
  // Promo banners fetched from the backend (banners_lst_t for this location).
  const [banners, setBanners] = useState([]);
  // Food shops (shop_list_t for category 1) -> Popular Restaurants / Explore Shops.
  const [shops, setShops] = useState([]);
  // State to track if RestaurantsList should be shown
  const [showRestaurantsList, setShowRestaurantsList] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState(null);
  // State for food shop items screen
  const [selectedFoodShop, setSelectedFoodShop] = useState(null);
  // Search bar state
  const [searchQuery, setSearchQuery] = useState('');

  // Filtered categories based on search query
  const getFilteredCategories = (categories) => {
    if (!searchQuery.trim()) return categories;
    const query = searchQuery.toLowerCase();
    return categories.filter(cat =>
      cat.label.toLowerCase().includes(query)
    );
  };

  // Filtered shops/restaurants based on search query
  const getFilteredShops = (shops) => {
    if (!searchQuery.trim()) return shops;
    const query = searchQuery.toLowerCase();
    return shops.filter(shop =>
      shop.name.toLowerCase().includes(query) ||
      (shop.cuisine && shop.cuisine.toLowerCase().includes(query)) ||
      (shop.place && shop.place.toLowerCase().includes(query))
    );
  };

  // True until the screen's first data loads, so we can show a spinner instead of
  // the static demo categories/restaurants in the meantime.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const subP = getSubCategories(FOOD_CATEGORY_ID, LOCATION_ID)
      .then(list => {
        console.log('[FOOD] getSubCategories success:', list);
        if (!cancelled) setSubCategories(list);
      })
      .catch(e => console.log('[FOOD] getSubCategories error:', e.message));
    const bannerP = getBanners(LOCATION_ID)
      .then(list => {
        if (!cancelled) setBanners(list);
      })
      .catch(e => console.log('[FOOD] getBanners error:', e.message));
    const shopP = getShopList({ shopIds: 0, categoryId: FOOD_CATEGORY_ID, locationId: LOCATION_ID })
      .then(list => {
        console.log('[FOOD] Popular Restaurants Near You:', list);
        if (!cancelled) setShops(list);
      })
      .catch(e => console.log('[FOOD] getShopList error:', e.message));

    // Once all three initial fetches settle, drop the loading spinner.
    Promise.allSettled([subP, bannerP, shopP]).then(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // API subcategories mapped into card items, each carrying the shop_id list
  // (GROUP_CONCAT) used to fetch its shops on tap.
  const categoryItems = subCategories.map(c => ({
    id: c.sub_category_id ?? c.id,
    label: c.sub_category_name,
    uri: c.sub_category_image ? { uri: c.sub_category_image } : null,
    shopIds: c.shop_id,
    categoryId: c.category_id,
  }));

  // Split the fetched banners into their UI slots for this (food) tab. Each falls
  // back to its bundled image (via BannerCarousel) when none exist.
  const mainBanners = filterBanners(banners, {
    type: BANNER_TYPE.MAIN,
    categoryId: BANNER_CATEGORY.FOOD,
  });
  const offerBanners = filterBanners(banners, {
    type: BANNER_TYPE.OFFER,
    categoryId: BANNER_CATEGORY.FOOD,
  });

  // Real food shops from /getshoplist. "Popular Restaurants" = highest-rated
  // first; "Explore Shops" lists them all. Both fall back to the static demo
  // lists while the API loads / if it returns nothing.
  const popularItems = shops.length
    ? [...shops]
        .sort((a, b) => (Number(b.shop_rating) || 0) - (Number(a.shop_rating) || 0))
        .map(toRestaurantCard)
    : POPULAR;
  const exploreItems = shops.length ? shops.map(toShopRowCard) : SHOPS;

  // Tapping a real shop opens its items (FoodShopItems). Demo rows have no
  // `.shop`, so they do nothing.
  const handleShopPress = shop => {
    if (shop) setSelectedFoodShop(shop);
  };

  // Handle banner tap - show RestaurantsList
  const handleBannerPress = banner => {
    if (banner) {
      setSelectedBanner(banner);
      setShowRestaurantsList(true);
    }
  };

  // Open the shops that serve the tapped subcategory (shop_list_t, category 1).
  const openCategory = cat => {
    console.log('[FOOD] subcategory tapped:', {
      label: cat.label,
      shopIds: cat.shopIds,
    });
    // For food, open RestaurantsList with category data
    // cat.shopIds contains the shop IDs from getShopSubCategories
    setSelectedBanner({
      banner_name: cat.label,
      shop_id: cat.shopIds, // This is the shop_id(s) from getShopSubCategories
      isCategory: true, // Flag to indicate this is from category, not banner
    });
    setShowRestaurantsList(true);
  };

  return (
    <>
      <SafeAreaView style={styles.safeContainer} edges={['bottom']}>
        <View style={styles.content}>
        {/* SEARCH BAR */}
        <View style={styles.searchBarContainer}>
          <AnimatedSearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholders={[
              'Search for items...',
              'Find restaurants...',
              'Browse cuisines...',
              'Discover food...',
            ]}
            style={styles.searchBar}
          />
        </View>

        {/* Colored strip is only half the banner height; the banner (next sibling)
            is pulled up over it so it sits 50% inside the strip and 50% below. */}
        <View style={styles.bannerContainer} />
        {/* Promo banners from the backend. Falls back to the bundled FOOD &
            TREATS banner while the API loads or if none exist for this location. */}
        <View style={styles.bannerFloat}>
          <BannerCarousel
            banners={mainBanners}
            fallback={foodTreats}
            imageStyle={styles.banner}
            dotColor={ORANGE}
            onPress={handleBannerPress}
          />
        </View>

        {/* ---- Everything below the banner matches demo2.jpeg ---- */}

        {loading ? (
          // Still fetching — spinner instead of the static demo categories/restaurants.
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={ORANGE} />
          </View>
        ) : (
          <>
        {/* Explore Categories — real food subcategories from the backend; tapping
            one opens the shops that serve it. Falls back to the static promo
            cards while the API loads or if it returns nothing. */}
        <SectionHeader title="Explore All Stores" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {getFilteredCategories(categoryItems.length
            ? categoryItems
            : CATEGORIES.map(item => ({ ...item, label: item.id }))).map(item => (
            categoryItems.length ? (
              <SubCategoryCard key={item.id} item={item} onPress={() => openCategory(item)} />
            ) : (
              <CategoryCard key={item.id} item={item} />
            )
          ))}
        </ScrollView>

        {/* Popular Restaurants Near You */}
        <SectionHeader title="Popular Restaurants Near You" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.restRow}
        >
          {getFilteredShops(popularItems).map(item => (
            <RestaurantCard key={item.id} item={item} onPress={handleShopPress} />
          ))}
        </ScrollView>

        {/* Offer banners (banner_type 3) below Popular Restaurants; falls back to the
            bundled Freshly Baked Delights banner while the API loads or if none exist. */}
        <BannerCarousel
          banners={offerBanners}
          fallback={bakedBanner}
          imageStyle={styles.freshBanner}
          dotColor={ORANGE}
        />

        {/* Explore Shops */}
        <SectionHeader title="Explore Shops" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map(f => (
            <TouchableOpacity key={f.label} style={styles.filterChip} activeOpacity={0.8}>
              <Image source={f.icon} style={styles.filterIcon} resizeMode="contain" />
              <Text style={styles.filterText}>
                {f.label}
                {f.dropdown ? ' ▾' : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.shopList}>
          {getFilteredShops(exploreItems).map(item => (
            <ShopRow key={item.id} item={item} onPress={handleShopPress} />
          ))}
        </View>
          </>
        )}
        </View>
      </SafeAreaView>

      {/* CartBar - shown at HomeScreen level for both tabs */}

      {/* RestaurantsList Modal - overlays the entire screen */}
      <Modal
        visible={showRestaurantsList}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowRestaurantsList(false)}
      >
        <RestaurantsList
          route={{ params: { banner: selectedBanner } }}
          navigation={{
            goBack: () => setShowRestaurantsList(false),
          }}
          onSelectShop={setSelectedFoodShop}
          customer={customer}
          location={location}
          onNavigateToOrders={onNavigateToOrders}
        />
      </Modal>

      {/* FoodShopItems Modal - opened when a shop is selected from RestaurantsList */}
      {selectedFoodShop && (
        <FoodShopItems
          shop={selectedFoodShop}
          onClose={() => setSelectedFoodShop(null)}
          customer={customer}
          location={location}
          onNavigateToOrders={onNavigateToOrders}
          // foodCart={foodCart}  // COMMENTED: food items now use DailyNeedsCart
        />
      )}
    </>
  );
};

export default FoodScreen;

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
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

  // ---- Banner (unchanged) ----
  banner: {
    width: wp('95%'),
    height: wp('35%'),
    borderRadius: 16,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: ORANGE,
  },
  // Colored strip behind the top half of the banner (half the banner height).
  bannerContainer: {
    backgroundColor: '#f0c392',
    height: wp('17.5%'),
    borderBottomWidth: 1,
    borderBottomColor: ORANGE,
  },
  // Banner is pulled up by half its height so it straddles the strip's bottom
  // edge: top half over the colored strip, bottom half (and dots) below it.
  bannerFloat: {
    marginTop: wp('-17.5%'),
    marginBottom: wp('5%'),
  },

  // ---- Search Bar ----
  searchBarContainer: {
    paddingHorizontal: wp('4%'),
    // paddingVertical: 12,
    paddingBottom: hp('2%'),
    paddingTop: hp('0%'),
    backgroundColor: '#f0c392',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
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
    paddingHorizontal: wp('4%'),
  },

  // ---- Section header with divider ----
  sectionHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    // paddingHorizontal: wp('4%'),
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
  categoryRow: {
    paddingHorizontal: wp('4%'),
  },
  catCard: {
    width: wp('40%'),
    // height: hp('50%'),
    aspectRatio: 467 / 250,
    borderRadius: 14,
    overflow: 'hidden',
    marginRight: 12,
  },
  catImage: {
    width: '100%',
    height: '100%',
  },


  // categoryItem: {
  //   alignItems: 'center',
  //   width: wp('40%'),
  //   marginRight: wp('3%'),
  // },
  // categoryCircle: {
  //   width: wp('40%'),
  //   height: wp('22%'),
  //   alignItems: 'center',
  // },

  // ---- Food subcategory card (API-driven, tappable) ----
  subCatCard: {
    alignItems: 'center',
    width: wp('38%'),
    marginRight: wp('3%'),
  },
  subCatImageWrap: {
    width: wp('38%'),
    height: wp('20%'),
    borderRadius: wp('3%'),
    overflow: 'hidden',
    backgroundColor: '#FBE6CF',
  },
  subCatImage: {
    width: '100%',
    height: '100%',
  },
  subCatLabel: {
    fontSize: 12,
    color: '#333333',
    marginTop: 8,
    fontWeight: '500',
    textAlign: 'center',
  },

  // ---- Popular Restaurants ----
  restRow: {
    paddingHorizontal: wp('4%'),
    paddingVertical: 2,
  },
  restCard: {
    width: wp('58%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    marginRight: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  restImage: {
    width: '100%',
    height: wp('28%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  offerBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: ORANGE,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    maxWidth: '80%',
  },
  offerBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  restEmoji: {
    fontSize: wp('16%'),
  },
  restImageInner: {
    width: '100%',
    height: '100%',
  },
  restBody: {
    padding: 10,
  },
  restTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  restName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginRight: 8,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: GREEN,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  ratingPillStar: {
    color: '#FFFFFF',
    fontSize: 11,
    marginLeft: 2,
  },
  restType: {
    fontSize: 12,
    color: '#888888',
    marginTop: 4,
  },
  restDelivery: {
    fontSize: 12,
    color: GREEN,
    fontWeight: '600',
    marginTop: 3,
  },

  // ---- Freshly Baked Delights banner ----
  freshBanner: {
    width: wp('92%'),
    height: wp('28%'),
    borderRadius: 14,
    alignSelf: 'center',
    marginTop: 18,
  },

  // ---- Explore Shops : filter chips ----
  filterRow: {
    paddingHorizontal: wp('4%'),
    paddingBottom: 4,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 10,
    backgroundColor: '#FFFFFF',
  },
  filterIcon: {
    width: wp('4%'),
    height: wp('4%'),
    marginRight: 6,
  },
  filterText: {
    fontSize: 13,
    color: '#444444',
    fontWeight: '600',
  },

  // ---- Shop list ----
  shopList: {
    paddingHorizontal: wp('4%'),
    marginTop: 6,
  },
  shopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F2',
  },
  shopImage: {
    width: wp('34%'),
    height: wp('24%'),
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  shopOfferBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: ORANGE,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    maxWidth: '85%',
  },
  shopOfferBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  shopImageInner: {
    width: '100%',
    height: '100%',
  },
  shopEmoji: {
    fontSize: wp('9%'),
  },
  shopInfo: {
    flex: 1,
    marginLeft: 12,
  },
  shopName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  shopCuisine: {
    fontSize: 12,
    color: '#888888',
    marginTop: 2,
  },
  shopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  shopRating: {
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
  },
  shopMeta: {
    fontSize: 12,
    color: '#666666',
  },
  shopLocation: {
    fontSize: 12,
    color: '#999999',
    marginTop: 3,
  },
  shopMore: {
    fontSize: 18,
    color: '#BBBBBB',
    paddingHorizontal: 6,
  },
  restNameContainer: {
    flex: 1,
    flexDirection: 'column',
  },
  restCardMuted: {
    opacity: 0.6,
  },
  restImageMuted: {
    opacity: 0.5,
  },
  restImageInnerMuted: {
    opacity: 0.7,
  },
  restNameMuted: {
    color: '#999999',
  },
  restClosedBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E74C3C',
    marginTop: 3,
  },
  restOpenBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E8B4A',
    marginTop: 3,
  },
  ratingPillMuted: {
    opacity: 0.6,
  },
  restTypeMuted: {
    color: '#CCCCCC',
  },
  restDeliveryMuted: {
    color: '#CCCCCC',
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
  shopOpenBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E8B4A',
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
