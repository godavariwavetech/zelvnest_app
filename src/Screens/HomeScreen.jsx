import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  RefreshControl,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { 
  widthPercentageToDP as wp, 
  heightPercentageToDP as hp 
} from 'react-native-responsive-screen';

import FoodScreen from './FoodScreens/FoodScreen';
// import FoodCart from './FoodScreens/FoodCart';  // COMMENTED: Food items now use DailyNeedsCart
import GroceryScreen from './DailyNeedsScreens/GroceryHomeScreen';
import DailyNeedsCart from './DailyNeedsScreens/DailyNeedsCart';
import CartBar from '../components/CartBar';
import BannerCarousel from '../components/BannerCarousel';
import { useGroceryCart } from '../context/CartContext';
// import { useFoodCart as useFoodCartFromContext } from '../context/CartContext';  // COMMENTED: Food items now use DailyNeedsCart
import { getCategories } from '../api/categories';
import { getBanners, filterBanners } from '../api/banners';
import { BANNER_TYPE, BANNER_CATEGORY, DEFAULT_LOCATION_ID } from '../api/config';

const groceryTabImg = require('../assets/groceryTabImg.png');
const foodTabImg = require('../assets/foodTabImg.png');
const homeTopBanner = require('../assets/homeTopBanner.png');

const appLogo2 = require('../assets/appLogo2.png');

// Theme for the background around the tabs + status bar.
const THEME = {
  grocery: {
    status: '#8fccdb', // status bar background when Daily Needs is active
    // background: ['#bdeefa', '#8fccdb'], // sky blue
    background: ['#bdeefa', '#8fccdb'],
    border: '#0E7C9D', // teal ring on the active Daily Needs card
    headerBg: '#BDE8F3', // header background when Daily Needs is active
    // headerText: '#0E7C9D', // primary header text/icons (teal)
    // headerSubText: '#1593B8', // secondary header text, e.g. address

    headerText: '#177d9cff', // primary header text/icons (teal)
    headerSubText: '#0a83a8ff', // secondary header text, e.g. address
  },
  food: {
    status: '#f0c392', // status bar background when Food & Treats is active
    background: ['#fddab5', '#f0c392'], // orange
    border: '#EC7A1C', // orange ring on the active Food & Treats card
    headerBg: '#FBD9B5', // header background when Food & Treats is active
    headerText: '#C25E12', // primary header text/icons (dark orange)
    headerSubText: '#D9772A', // secondary header text, e.g. address
  },
};

const HomeScreen = ({ location, customer, address, onOpenProfileScreen, onNavigateToOrders }) => {
  // 'grocery' -> Daily Needs card, 'food' -> Food & Treats card
  const [selectedTab, setSelectedTab] = useState('grocery');

  // Header greeting. The title welcomes the signed-in customer by first name;
  // the subtitle shows the saved delivery address (from LocationDetails) when we
  // have one, otherwise falls back to the serviceable-area info / prompt.
  const firstName = typeof customer?.customer_name === 'string'
    ? customer.customer_name.trim().split(/\s+/)[0]
    : '';
  const greeting = firstName ? `HI, ${firstName}` : 'Welcome';
  // Trimmed, so a row whose full_address came back null, '' or whitespace-only
  // counts as "no address" and falls through to the prompt instead of rendering
  // an empty line.
  const savedAddress = String(address?.full_address || '').trim();
  const addressLine = savedAddress
    ? savedAddress
    : location
    ? 'Choose an address'
    : 'Set your delivery location';

  // Use persisted grocery cart from CartContext
  const { cart, entries: cartEntries, count: cartCount, total: cartTotal, add: addGrocery, decrement: decGrocery, remove: removeGrocery, clear: clearGrocery } = useGroceryCart();
  const [cartOpen, setCartOpen] = useState(false);

  // COMMENTED: Food items now use DailyNeedsCart
  // const foodCart = useFoodCartFromContext();
  // const [foodCheckoutOpen, setFoodCheckoutOpen] = useState(false);

  // Category cards fetched from the backend (getlocationctgrylist).
  const [categories, setCategories] = useState([]);
  // Promo banners fetched from the backend (banners_lst_t for this location).
  const [banners, setBanners] = useState([]);
  // Track remote-image load failures so we can fall back to the local banners.
  const [groceryImgError, setGroceryImgError] = useState(false);
  const [foodImgError, setFoodImgError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then(list => {
        if (!cancelled) setCategories(list);
      })
      .catch(e => console.log('[HOME] getCategories error:', e.message));
    getBanners(DEFAULT_LOCATION_ID)
      .then(list => {
        if (!cancelled) setBanners(list);
      })
      .catch(e => console.log('[HOME] getBanners error:', e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  // banner_type 4: the banner below the header, above the category tabs. It
  // carries a category_id, so show only the one for the currently selected tab
  // (category_id 0 = both); other tabs fall back to the bundled top banner.
  const topBanners = filterBanners(banners, {
    type: BANNER_TYPE.HOME_TOP,
    categoryId:
      selectedTab === 'grocery'
        ? BANNER_CATEGORY.DAILY_ESSENTIALS
        : BANNER_CATEGORY.FOOD,
  });
  // banner_type 2: the two category-card images (daily essentials / food).
  const groceryCardBanner = filterBanners(banners, {
    type: BANNER_TYPE.HOME_CATEGORY,
    categoryId: BANNER_CATEGORY.DAILY_ESSENTIALS,
  })[0];
  const foodCardBanner = filterBanners(banners, {
    type: BANNER_TYPE.HOME_CATEGORY,
    categoryId: BANNER_CATEGORY.FOOD,
  })[0];

  // Match each API category to its card slot by name; keep the local banner as a
  // fallback so the cards still render while loading or if the fetch fails.
  const foodCategory = categories.find(c => /food/i.test(c.category_name || ''));
  const groceryCategory = categories.find(c => c !== foodCategory);
  // Prefer the banner_type 2 image for each card; fall back to the category image.
  const groceryUri = groceryCardBanner?.banner_image || groceryCategory?.category_image;
  const foodUri = foodCardBanner?.banner_image || foodCategory?.category_image;

  // Reset the error flags whenever the remote URL changes (e.g. a fresh fetch),
  // so a new valid image gets a chance to load after a previous one failed.
  useEffect(() => setGroceryImgError(false), [groceryUri]);
  useEffect(() => setFoodImgError(false), [foodUri]);

  // Use the API image only when present AND it hasn't failed to load; otherwise
  // fall back to the local banner. Covers empty, missing, and broken URLs.
  const grocerySource = groceryUri && !groceryImgError ? { uri: groceryUri } : groceryTabImg;
  const foodSource = foodUri && !foodImgError ? { uri: foodUri } : foodTabImg;

  // Pull-to-refresh: bumping refreshKey remounts the active child screen (resets its state).
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshKey(k => k + 1);
      setRefreshing(false);
    }, 1200);
  };

  // Grocery cart operations
  const groceryOps = {
    add: addGrocery,
    dec: decGrocery,
    remove: removeGrocery,
    clear: clearGrocery,
  };

  // COMMENTED: Food items now use DailyNeedsCart
  // Shared food-cart entries mapped into the CartBar's thumbnail shape.
  // const foodBarEntries = foodCart.entries.map(e => ({
  //   item: {
  //     id: e.cartKey,
  //     image: e.item.item_image ? { uri: e.item.item_image } : null,
  //     tint: '#FFF3E0',
  //   },
  // }));

  const insets = useSafeAreaInsets();
  const isGrocery = selectedTab === 'grocery';
  const theme = isGrocery ? THEME.grocery : THEME.food;

  return (
    <View style={styles.root}>
      <StatusBar
        translucent
        backgroundColor={theme.status}
        barStyle="dark-content"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.headerText}
            colors={[theme.headerText]}
            progressViewOffset={insets.top + 8}
          />
        }
      >
        {/* COMMON HEADER (scrolls with content; themes with the selected tab) */}
        <LinearGradient
          colors={theme.background}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.topSection, { paddingTop: insets.top + 8 }]}
        >
        <View style={[styles.header, { backgroundColor: theme.headerBg }]}>
          <View style={styles.locationContainer}>
            <Text
              style={[styles.locationName, { color: theme.headerText }]}
              numberOfLines={1}
            >
              {greeting}
            </Text>

           {/* <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onOpenProfileScreen && onOpenProfileScreen('address')}
            >
              <Text
                style={[styles.address, { color: theme.headerSubText }]}
                numberOfLines={1}
              >
                {addressLine}
              </Text>
            </TouchableOpacity> */}

            <TouchableOpacity
  activeOpacity={0.7}
  onPress={() => onOpenProfileScreen && onOpenProfileScreen('address')}
  style={{ flexDirection: 'row', alignItems: 'center' }}
>
  <Text
    style={[
      styles.address,
      { color: theme.headerSubText, flexShrink: 1 }
    ]}
    numberOfLines={1}
  >
    {addressLine}
  </Text>

  <Text
    style={{
      color: theme.headerSubText,
      fontSize: 18,
      fontWeight: 'bold',
      marginLeft: 4,
    }}
  >
    ⌄
  </Text>
</TouchableOpacity>
          </View>

          <Image
            source={appLogo2}
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>

        {/* TOP BANNER (banner_type 4, below header, above category cards). The
            strip is shown only when the selected tab actually has a type-4 banner;
            if that banner's image is empty/broken it falls back to the bundled
            top banner. Tabs with no type-4 banner hide the strip entirely. */}
        {topBanners.length > 0 && (
          <View
            style={{
              height: hp('12%'),
              // Strip background follows the selected tab: teal for daily
              // essentials, orange for food.
              backgroundColor: selectedTab === 'grocery' ? '#b1edfc' : '#fddab5',
              paddingBottom: 18,
              paddingTop: 0,
            }}
          >
            <BannerCarousel
              banners={topBanners}
              fallback={homeTopBanner}
              imageStyle={styles.topBanner}
              dotColor={theme.headerText}
              resizeMode="contain"
            />
          </View>
        )}
        

        {/* CATEGORY CARDS */}
        <View style={styles.cards}>
          {/* Daily Needs -> Grocery */}
          <TouchableOpacity
            style={[
              styles.cardWrapper,
              isGrocery ? styles.grocerySelected : styles.groceryUnselected,
            ]}
            activeOpacity={0.85}
            onPress={() => setSelectedTab('grocery')}
          >
            <Image
              source={grocerySource}
              style={styles.cardImage}
              resizeMode="cover"
              onError={() => setGroceryImgError(true)}
            />
          </TouchableOpacity>

          {/* Food & Treats -> Food */}
          <TouchableOpacity
            style={[
              styles.cardWrapper,
              !isGrocery ? styles.foodSelected : styles.foodUnselected,
            ]}
            activeOpacity={0.85}
            onPress={() => setSelectedTab('food')}
          >
            <Image
              source={foodSource}
              style={styles.cardImage}
              resizeMode="cover"
              onError={() => setFoodImgError(true)}
            />
          </TouchableOpacity>
        </View>
        </LinearGradient>

        {/* DYNAMIC CONTENT (common for both) */}
        {isGrocery ? (
          <GroceryScreen
            key={`grocery-${refreshKey}`}
            cart={cart}
            onAdd={groceryOps.add}
            onDec={groceryOps.dec}
            onRemove={groceryOps.remove}
            onClear={groceryOps.clear}
            customer={customer}
            location={location}
            onOpenProfileScreen={onOpenProfileScreen}
          />
        ) : (
          <FoodScreen
            key={`food-${refreshKey}`}
            customer={customer}
            location={location}
            onNavigateToOrders={onNavigateToOrders}
          />
        )}
      </ScrollView>

      {/* Floating cart bar — shows for both tabs since all items (grocery + food)
          now go to the same DailyNeedsCart */}
      {(cartCount > 0) && (
        <CartBar
          entries={cartEntries}
          count={cartCount}
          total={cartTotal}
          onPress={() => setCartOpen(true)}
        />
      )}

      {/* Grocery cart view */}
      <DailyNeedsCart
        visible={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={cartEntries}
        onInc={groceryOps.add}
        onDec={groceryOps.dec}
        onRemove={groceryOps.remove}
        onClear={groceryOps.clear}
        customer={customer}
        location={location}
        categoryId={2}
        onNavigateToOrders={onNavigateToOrders}
        onNavigateToGrocery={() => setCartOpen(false)}
      />

      {/* Food checkout — COMMENTED: Food items now use DailyNeedsCart */}
      {/* <FoodCart
        visible={foodCheckoutOpen}
        onClose={() => setFoodCheckoutOpen(false)}
        entries={foodCart.entries}
        onInc={foodCart.increment}
        onDec={foodCart.decrement}
        shop={foodCart.restaurant}
        customer={customer}
        location={location}
        onAddMore={() => setFoodCheckoutOpen(false)}
        onPlaced={() => foodCart.clear()}
        onNavigateToOrders={onNavigateToOrders}
        onNavigateToFood={() => setFoodCheckoutOpen(false)}
      /> */}
    </View>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Themed top section (header + cards)
  topSection: {
    paddingBottom: 10,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
    backgroundColor: '#BDE8F3',
  },
  locationContainer: {
    flex: 1,
  },
  locationName: {
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#0E7C9D',
  },
  address: {
    fontSize: 13,
    color: '#1593B8',
    marginTop: 4,
  },
  headerLogo: {
    width: wp('34%'),
    height: wp('18%'),
    marginLeft: 10,
  },

  // Top banner (below header, above category cards)
  topBanner: {
    width: wp('100%'),
    height: hp('10%'),
    // paddingVertical: hp('8%'),
    resizeMode: 'contain',
    // marginBottom: 4,
    // aspectRatio: 1452 / 244,
    // marginTop: 8,
    // marginBottom: 4,
    // marginHorizontal: wp('10%')
  },

  // Cards (real banner images, side by side)
  cards: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    position: 'relative',
    top: -14,
    // marginHorizontal: 12,
    // paddingHorizontal: 12,
  },
  cardWrapper: {
    aspectRatio: 738 / 400,
    paddingVertical: 0,
    
    marginHorizontal: 0,
    // borderTopLeftRadius: 16,
    // borderTopRightRadius: 16,
    // borderRadius: 14,
    // overflow: 'hidden',
    // borderWidth: 3,
    // borderColor: 'transparent',
  },
  // ---- Daily Needs (grocery) tab : teal theme ----
  grocerySelected: {
    flex: 1,
    paddingHorizontal: wp('1.3%'),
    borderTopWidth: 1,
    // borderLeftWidth: 1,
    borderRightWidth: 0.5,
    borderColor: '#0E7C9D',
    backgroundColor: '#8fccdb',
    borderTopRightRadius: 16,
    paddingTop: 13,
  },
  groceryUnselected: {
    flex: 1,
    paddingTop: 0,
    paddingHorizontal: wp('1.3%'),
    paddingBottom: 10,
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EC7A1C',
    borderRightWidth: 0.4,
    borderRightColor: '#EC7A1C',
    borderBottomRightRadius: 16,
    marginRight: -1,
    backgroundColor: '#FBD9B5',
  },

  // ---- Food & Treats (food) tab : orange theme ----
  foodSelected: {
    flex: 1,
    paddingTop: 10,
    borderWidth: 1,
    paddingHorizontal: wp('1.3%'),
    borderBottomWidth: 1,
    borderBottomColor: '#ec7a1c07',
    borderRightWidth: 1,
    borderRightColor: '#Eec7a1c07C7A1C',
    borderColor: '#EC7A1C',
    borderTopLeftRadius: 16,
    backgroundColor: '#f0c392',
  },
  foodUnselected: {
    flex: 1,
    paddingTop: 0,
    paddingBottom: 12,
    paddingHorizontal: wp('1.3%'),
    marginTop: 12,
    marginLeft: -1.5,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderLeftColor: '#0E7C9D',
    borderBottomColor: '#0E7C9D',
    borderRightWidth: 0.4,
    borderRightColor: '#0E7C9D',
    borderBottomLeftRadius: 16,
    backgroundColor: '#BDE8F3',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    marginVertical: 0,
    borderRadius: wp('2%')
    // marginHorizontal: wp('1%')
  },

  // Scroll container
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: hp('12%'),
  },
});
