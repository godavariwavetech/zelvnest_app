import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  FlatList,
  Modal,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getItemsList, getShopListFull } from '../../api/catalog';
import { useAvailabilityRefresh } from '../../hooks/useAvailabilityRefresh';
// import FoodCart from './FoodCart';  // COMMENTED: Food items now use DailyNeedsCart
import FoodItemDetails from './FoodItemDetails';
import DailyNeedsCart from '../DailyNeedsScreens/DailyNeedsCart';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { useGroceryCart } from '../../context/CartContext';
import { createGuardedAdd } from '../../utils/guardedCartAdd';
import { CartConflictHost } from '../../components/CartConflictModal';
import { qtyOf, findCartKey } from '../../utils/groceryCart';
import CartBar from '../../components/CartBar';
import VegIndicator from '../../components/VegIndicator';
import {
  isItemUnavailable,
  isVariantAvailable,
  isShopClosed,
  UNAVAILABLE_LABEL,
} from '../../utils/availability';

// Normalize a food item the SAME way addItemToCart stores it, so cart lookups
// (which key off item_id, falling back to id) resolve to the same base key.
const matchShape = item => ({
  ...item,
  item_id: item?.item_id || item?.id,
  item_name: item?.item_name || item?.name,
});

const backIcon = require('../../assets/icons/back.png');
const defaultItemImage = require('../../assets/foodOnboarding.png');
const fallbackShopImage = require('../../assets/popularRestaurants/popularRes1.png');

const LOCATION_ID = 1;
const FOOD_CATEGORY_ID = 1;

// Loose match so an item tagged "non veg" still matches a filter named "Non-Veg"
// (the chip labels come from /getshoplist filter_names, items carry filter_one).
const filterMatches = (itemTag, filterName) => {
  const a = String(itemTag || '').toLowerCase().trim();
  const b = String(filterName || '').toLowerCase().trim();
  return !!a && !!b && (a.includes(b) || b.includes(a));
};

// Food item card displayed in grid
const FoodItemCard = ({ item, onAddPress, onDetailsPress, cartCount = 0, onIncrement, onDecrement, cartEntry, shopClosed = false }) => {
  const [imgError, setImgError] = useState(false);
  // Every size switched off / outside its window, or the restaurant is closed:
  // details stay visible, ordering stops.
  const unavailable = shopClosed || isItemUnavailable(item);

  // Get first quantity as default
  const firstQuantity = item.quantities && item.quantities[0] ? item.quantities[0] : null;

  return (
    <TouchableOpacity style={styles.itemCard} activeOpacity={0.85} onPress={() => onDetailsPress && onDetailsPress(item)}>
      {/* Item Image */}
      <View style={styles.itemImageWrap}>
        {!imgError && item.item_image ? (
          <Image
            source={
              typeof item.item_image === 'string'
                ? { uri: item.item_image }
                : item.item_image
            }
            style={styles.itemImage}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Image
            source={defaultItemImage}
            style={styles.itemImage}
            resizeMode="cover"
          />
        )}

        {/* Veg / non-veg marker (from filter_one) */}
        <VegIndicator filterOne={item.filter_one} style={styles.vegBadge} />

        {/* Heart icon */}
        <WishlistHeart
          entry={toWishlistEntry(
            { ...item, item_id: item.item_id || item.id || item.item_name },
            { table_name: 'food_items', shop_id: item.shop_id },
          )}
          buttonStyle={styles.heartBtn}
          iconStyle={styles.heartIcon}
        />
      </View>

      {/* Item Info */}
      <View style={styles.itemInfo}>
        {/* Item Name */}
        <Text style={styles.itemName} numberOfLines={2}>
          {item.item_name}
        </Text>

        {/* Item Description */}
        {item.item_description && (
          <Text style={styles.itemDescription} numberOfLines={1}>
            {item.item_description}
          </Text>
        )}

        {/* Quantity Info (first quantity) */}
        {firstQuantity && (
          <View style={styles.quantityInfo}>
            <Text style={styles.measurementType} numberOfLines={1}>
              {firstQuantity.measurement_type}
            </Text>
          </View>
        )}
        {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}

        {/* Price and ADD button */}
        <View style={styles.priceRow}>
          {firstQuantity && (
            <View style={styles.priceSection}>
              {firstQuantity.discount_percentage > 0 && (
                <View style={styles.priceStack}>
                  <Text style={styles.actualPrice}>
                    ₹{firstQuantity.actual_price}
                  </Text>
                  <Text style={styles.sellingPrice}>
                    ₹{firstQuantity.selling_price}
                  </Text>
                </View>
              )}
              {!firstQuantity.discount_percentage ||
              firstQuantity.discount_percentage === 0 ? (
                <Text style={styles.sellingPrice}>
                  ₹{firstQuantity.selling_price}
                </Text>
              ) : null}
            </View>
          )}
          {cartCount > 0 && cartEntry ? (
            <View style={styles.qtyStepper}>
              <TouchableOpacity
                style={styles.qtyBtn}
                activeOpacity={0.7}
                onPress={() => onDecrement && onDecrement(cartEntry.cartKey)}
              >
                <Text style={styles.qtySign}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{cartCount}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                activeOpacity={0.7}
                onPress={() => onIncrement && onIncrement(cartEntry.cartKey)}
              >
                <Text style={styles.qtySign}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.addBtn, unavailable && styles.addBtnDisabled]}
              activeOpacity={unavailable ? 1 : 0.8}
              disabled={unavailable}
              onPress={() => onAddPress && onAddPress(item)}
            >
              <Text style={styles.addBtnText}>ADD</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

    </TouchableOpacity>
  );
};

// Category/Cuisine chip
const CategoryChip = ({ label, isSelected, onPress }) => {
  return (
    <TouchableOpacity
      style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Text
        style={[
          styles.categoryChipText,
          isSelected && styles.categoryChipTextActive,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

// initialItem: show only this item's details, without the restaurant page (Wishlist);
// closing the details then closes the whole screen. initialWishlistSource keeps that item's heart on the
// wishlist entry it was opened from.
const FoodShopItems = ({ shop, onClose, customer, location, onNavigateToOrders, foodCart = null, initialItem = null, initialWishlistSource = null }) => {  // foodCart param kept for backward compat but not used - food items now use DailyNeedsCart
  const insets = useSafeAreaInsets();
  
  // Use the shared grocery cart for food items
  const { add: addToCart, entries: cartEntries, increment, decrement, remove, clear: clearCart, count: cartCount, total: cartTotal } = useGroceryCart();

  const [items, setItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  // filter_name list for THIS shop, from /getshoplist (empty until loaded). These
  // become the category chips instead of the items' own filter_one tags.
  const [shopFilterNames, setShopFilterNames] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedQuantity, setSelectedQuantity] = useState(null);

  // Item details modal
  const [detailItem, setDetailItem] = useState(initialItem);
  const [isShopInactive, setIsShopInactive] = useState(false);
  
  // Cart visibility state
  const [cartOpen, setCartOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Menu (item names) bottom-sheet. Selecting a name pins the grid to that item.
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuItemId, setMenuItemId] = useState(null);
  const idOf = it => it.item_id || it.id || it.item_name;

  // Calculate shop status on mount/change
  useEffect(() => {
    if (!shop) return;
    
    // Open/closed comes from the backend (/getshoplist shop_active_status, computed
    // on IST from the weekly holiday, the dashboard switch and both opening
    // windows). It is not recalculated from the phone clock here.
    setIsShopInactive(isShopClosed(shop));
  }, [shop]);

  // Fetch items from API
  useEffect(() => {
    if (!shop || !shop.shop_items_tb_nm) return;

    let cancelled = false;

    const loadItems = async () => {
      setLoading(true);
      try {
        const itemsList = await getItemsList(shop.shop_items_tb_nm, shop.shop_id);

        if (!cancelled) {
          setItems(itemsList);
          setFilteredItems(itemsList);

          // Set 'All' as the initial selected category to show all items
          setSelectedCategory('All');
        }
      } catch (e) {
        console.log('[FoodShopItems] Error loading items:', e.message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadItems();

    return () => {
      cancelled = true;
    };
  }, [shop]);

  // Load this shop's filter_names from /getshoplist (the food category's filter
  // rows), keeping only the ones whose GROUP_CONCAT(shop_id) includes this shop.
  // These become the category chips (replacing the items' filter_one tags).
  useEffect(() => {
    if (!shop || shop.shop_id == null) {
      setShopFilterNames([]);
      return undefined;
    }
    let cancelled = false;
    getShopListFull({ shopIds: 0, categoryId: FOOD_CATEGORY_ID, locationId: LOCATION_ID })
      .then(({ filters }) => {
        if (cancelled) return;
        const shopId = String(shop.shop_id);
        const names = [];
        (filters || []).forEach(f => {
          const name = String(f.filter_name || '').trim();
          if (!name) return; // skip empty / whitespace filter names
          const belongsToShop = (f.shopIds || []).some(id => String(id) === shopId);
          if (belongsToShop && !names.includes(name)) names.push(name);
        });
        console.log('[FoodShopItems] %d filter_name(s) for shop %s', names.length, shopId);
        setShopFilterNames(names);
      })
      .catch(e => {
        console.log('[FoodShopItems] getShopList error:', e.message);
        if (!cancelled) setShopFilterNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, [shop]);

  // Fresh items (each size carries its backend availability) plus this shop's
  // fresh /getshoplist row, so the open/closed flag the screen was opened with
  // is replaced by the current one. Used by pull-to-refresh and by the periodic
  // availability refresh.
  const reloadFromBackend = useCallback(async () => {
    if (!shop?.shop_items_tb_nm) return;
    const [itemsList, { shops, filters }] = await Promise.all([
      getItemsList(shop.shop_items_tb_nm, shop.shop_id),
      getShopListFull({ shopIds: 0, categoryId: FOOD_CATEGORY_ID, locationId: LOCATION_ID }),
    ]);
    setItems(itemsList);
    const shopId = String(shop.shop_id);
    const freshShop = (shops || []).find(s => String(s.shop_id ?? s.id) === shopId);
    if (freshShop) setIsShopInactive(isShopClosed(freshShop));
    const names = [];
    (filters || []).forEach(f => {
      const name = String(f.filter_name || '').trim();
      if (!name) return;
      if ((f.shopIds || []).some(id => String(id) === shopId) && !names.includes(name)) names.push(name);
    });
    setShopFilterNames(names);
  }, [shop]);

  const onRefresh = async () => {
    if (refreshing || !shop?.shop_items_tb_nm) return;
    setRefreshing(true);
    try {
      await reloadFromBackend();
    } catch (e) {
      console.log('[FoodShopItems] refresh error:', e.message);
    } finally {
      setRefreshing(false);
    }
  };

  // Silent reload every minute (and on returning to the app) so a shop or item
  // that opens/closes while this screen is open is shown correctly.
  useAvailabilityRefresh(!!shop, () => {
    reloadFromBackend().catch(e => console.log('[FoodShopItems] availability refresh error:', e.message));
  });

  // Category chips: this shop's filter_names from /getshoplist, with a fallback to
  // the items' distinct filter_one tags while the filters load / if none exist.
  const categories = useMemo(() => {
    if (shopFilterNames.length > 0) return shopFilterNames;
    return [
      ...new Set(items.map(item => String(item.filter_one || '').trim()).filter(Boolean)),
    ];
  }, [shopFilterNames, items]);

  // Filter items by category and search. A Menu selection pins the grid to that
  // single item until the user picks a category or types in search.
  useEffect(() => {
    if (menuItemId != null) {
      setFilteredItems(items.filter(item => idOf(item) === menuItemId));
      return;
    }

    let filtered = items;

    // Filter by the selected filter_name, matched against each item's filter_one
    // tag. 'All' shows every item.
    if (selectedCategory && selectedCategory !== 'All') {
      filtered = filtered.filter(item => filterMatches(item.filter_one, selectedCategory));
    }

    // Filter by search text
    if (searchText.trim()) {
      filtered = filtered.filter(item =>
        item.item_name?.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    setFilteredItems(filtered);
  }, [selectedCategory, searchText, items, menuItemId]);

  // Handle ADD button press
  const handleAddPress = (item) => {
    if (!item.quantities || item.quantities.length === 0) {
      return;
    }
    // Closed restaurant or no orderable size: nothing to add (the card's ADD is
    // already disabled; this also covers the details sheet's onAdd).
    if (isShopInactive || isItemUnavailable(item)) return;

    // If only one quantity, add directly
    if (item.quantities.length === 1) {
      addItemToCart(item, item.quantities[0]);
    } else {
      // Show quantity selection modal
      setSelectedItem(item);
      setSelectedQuantity(null);
    }
  };

  // Add item to DailyNeedsCart with selected quantity
  // Food items are marked with category: 'Food' and include shop info
  const addItemToCart = (item, quantity) => {
    if (!item || !quantity) return;
    if (isShopInactive || !isVariantAvailable(quantity)) return;

    // Mark item as food and include shop info for grouping in cart
    const cartItem = {
      ...item,
      category: 'Food',
      category_id: 1,
      shop_id: shop.shop_id,
      shop_name: shop.shop_name,
      shop_image: shop.shop_image,
      // Ensure required fields for CartContext
      item_id: item.item_id || item.id,
      item_name: item.item_name || item.name,
      item_image: item.item_image,
      // Add 'image' property for CartBar to display thumbnails
      image: item.item_image ? (typeof item.item_image === 'string' ? { uri: item.item_image } : item.item_image) : null,
      price: Number(quantity.selling_price) || 0,
      mrp: Number(quantity.actual_price) || Number(quantity.selling_price) || 0,
    };

    // Add to the shared cart with the selected quantity. Food & Treats can't be
    // ordered together with water or Daily Needs items: if the cart holds
    // another kind, this prompts to clear it first.
    createGuardedAdd({ cart: cartEntries, onAdd: addToCart, onClear: clearCart })(cartItem, quantity);

    // Clear modals
    setSelectedItem(null);
    setSelectedQuantity(null);
  };

  // Tapping an item in the Menu sheet pins the grid to just that item. The pin
  // clears when the user picks a category or types in search (see selectCategory).
  const handleMenuItemPress = item => {
    setMenuOpen(false);
    setSearchText('');
    setSelectedCategory('All');
    setMenuItemId(idOf(item));
  };

  // Category chip tap clears any pinned Menu item so the chip filter applies.
  const selectCategory = cat => {
    setMenuItemId(null);
    setSelectedCategory(cat);
  };

  if (!shop) {
    return null;
  }

  // The size picker, item details and cart: each is its own Modal, shared by the
  // restaurant page and by an item opened straight from the Wishlist.
  const itemModals = (
    <>
      {/* "Order separately" prompt; mounted here so it shows above this Modal. */}
      <CartConflictHost />
      {/* Quantity Selection Modal */}
      {selectedItem && selectedItem.quantities && selectedItem.quantities.length > 1 && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setSelectedItem(null)}
        >
          <View style={styles.quantityModalOverlay}>
            <View style={styles.quantityModalContent}>
              {/* Header */}
              <View style={styles.quantityModalHeader}>
                <Text style={styles.quantityModalTitle}>
                  {selectedItem.item_name}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setSelectedItem(null)}
                >
                  <Text style={styles.quantityModalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Quantity Options with Checkboxes */}
              <ScrollView style={styles.quantityList}>
                {selectedItem.quantities.map((qty, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.quantityOption,
                      selectedQuantity?.id === qty.id && styles.quantityOptionSelected,
                      !isVariantAvailable(qty) && styles.quantityOptionDisabled,
                    ]}
                    activeOpacity={0.8}
                    // A size that is switched off / outside its window cannot be picked.
                    disabled={!isVariantAvailable(qty)}
                    onPress={() => setSelectedQuantity(qty)}
                  >
                    {/* Checkbox */}
                    <View
                      style={[
                        styles.checkbox,
                        selectedQuantity?.id === qty.id &&
                          styles.checkboxChecked,
                      ]}
                    >
                      {selectedQuantity?.id === qty.id && (
                        <Text style={styles.checkmark}>✓</Text>
                      )}
                    </View>

                    <View style={styles.quantityOptionContent}>
                      <Text style={styles.quantityOptionMeasurement}>
                        {qty.measurement_type}
                        {!isVariantAvailable(qty) ? ` · ${UNAVAILABLE_LABEL}` : ''}
                      </Text>
                      <View style={styles.quantityOptionPrices}>
                        {qty.discount_percentage > 0 && (
                          <>
                            <Text
                              style={
                                styles.quantityOptionActualPrice
                              }
                            >
                              ₹{qty.actual_price}
                            </Text>
                            <Text
                              style={styles.quantityOptionDiscount}
                            >
                              {qty.discount_percentage}% OFF
                            </Text>
                          </>
                        )}
                      </View>
                    </View>
                    <Text style={styles.quantityOptionSellingPrice}>
                      ₹{qty.selling_price}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Add to Cart Button */}
              <TouchableOpacity
                style={[
                  styles.quantityModalAddBtn,
                  !selectedQuantity && styles.quantityModalAddBtnDisabled,
                ]}
                activeOpacity={0.8}
                disabled={!selectedQuantity}
                onPress={() => {
                  if (selectedQuantity) {
                    addItemToCart(selectedItem, selectedQuantity);
                  }
                }}
              >
                <Text style={styles.quantityModalAddBtnText}>
                  Add to Cart
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Food Item Details Modal */}
      <FoodItemDetails
        visible={!!detailItem}
        onClose={() => {
          setDetailItem(null);
          if (initialItem) onClose && onClose();
        }}
        item={detailItem}
        cart={cartEntries}
        onAdd={handleAddPress}
        onDec={decrement}
        shopItems={items}
        onSelectItem={setDetailItem}
        wishlistSource={initialWishlistSource || { table_name: shop?.shop_items_tb_nm }}
        shopStatusMap={{ [String(shop?.shop_id || '0')]: { is_active: !isShopInactive } }}
        cartEntries={cartEntries}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onCartPress={() => setCartOpen(true)}
      />

      {/* Cart modal */}
      <DailyNeedsCart
        visible={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={cartEntries}
        onInc={addToCart}
        onDec={decrement}
        onRemove={remove}
        onClear={clearCart}
        customer={customer}
        location={location}
        categoryId={FOOD_CATEGORY_ID}
        onNavigateToOrders={() => {
          // Leave this restaurant's items modal, then let HomeScreen switch to Orders.
          onClose && onClose();
          onNavigateToOrders && onNavigateToOrders();
        }}
        onNavigateToGrocery={() => {
          // "Continue Shopping" — close the items modal, landing back on the Food tab.
          onClose && onClose();
        }}
      />
    </>
  );

  // Opened on a single item (Wishlist): the restaurant page is not rendered at all.
  // Mounting its Modal together with the details Modal would put the page on top on
  // Android, because the nested Modal is created, and so shown, first.
  if (initialItem) return itemModals;

  return (
    <Modal
      visible={true}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle="light-content"
        />

        {/* Shop Hero Section with Image Background */}
        <View style={styles.heroSection}>
          {/* Background Image */}
          <Image
            source={
              shop.shop_image && shop.shop_image !== ''
                ? typeof shop.shop_image === 'string'
                  ? { uri: shop.shop_image }
                  : shop.shop_image
                : fallbackShopImage
            }
            style={styles.heroBackground}
            resizeMode="cover"
            defaultSource={fallbackShopImage}
          />

          {/* Dark Overlay */}
          <View style={styles.heroOverlay} />

          {/* Top Row: Back Button + Shop Name + More Button */}
          <View style={[styles.heroTopBar, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity
              style={styles.heroBackBtn}
              activeOpacity={0.7}
              onPress={onClose}
            >
              <Image
                source={backIcon}
                style={styles.heroBackIcon}
                resizeMode="contain"
              />
            </TouchableOpacity>

            <Text style={styles.heroShopNameHeader} numberOfLines={1}>
              {shop.shop_name}
            </Text>

            {/* <TouchableOpacity style={styles.heroMoreBtn} activeOpacity={0.7}>
              <Text style={styles.heroMoreIcon}>⋮</Text>
            </TouchableOpacity> */}
          </View>

          {/* Shop Details: Delivery, Rating, Search */}
          <View style={styles.heroBottomContent}>
            {/* Delivery, Distance, Location */}
            <Text style={styles.heroMeta} numberOfLines={1}>
              {[
                shop.delivery_time || '24 mins',
                `${Number(shop.distance || 3).toFixed(1)} km`,
                shop.area,
              ]
                .filter(Boolean)
                .join(' | ')}
            </Text>

            {/* Rating */}
            <View style={styles.heroRatingRow}>
              <Text style={styles.heroRating}>★ ★ ★ ★ ★</Text>
              <Text style={styles.heroRatingCount}>
                ({shop.rating_count || '600+' + ' ' + 'ratings'})
              </Text>
            </View>

            {/* Search Box */}
            <View style={styles.heroSearchBox}>
              <TextInput
                style={styles.heroSearchInput}
                placeholder={`Search on ${shop.shop_name}`}
                placeholderTextColor="#999999"
                value={searchText}
                onChangeText={t => {
                  setMenuItemId(null);
                  setSearchText(t);
                }}
              />
            </View>
          </View>
        </View>

        {/* Categories/Cuisines horizontal scroll — only when this shop actually
            has filter_names; otherwise the row (and the lone "All" chip) is hidden. */}
        {categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoriesScroll}
            contentContainerStyle={styles.categoriesRow}
          >
            {/* 'All' Category Button */}
            <CategoryChip
              key="all"
              label="All"
              isSelected={selectedCategory === 'All' && menuItemId == null}
              onPress={() => selectCategory('All')}
            />

            {/* Individual Categories */}
            {categories.map((cat, index) => (
              <CategoryChip
                key={`${cat}-${index}`}
                label={cat}
                isSelected={selectedCategory === cat && menuItemId == null}
                onPress={() => selectCategory(cat)}
              />
            ))}
          </ScrollView>
        )}

        {/* Items Grid */}
        <FlatList
          style={styles.grid}
          data={filteredItems}
          // Re-render rows when the cart changes (otherwise FlatList keeps the old
          // row and the ADD button never switches to the quantity stepper).
          extraData={cartEntries}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          keyExtractor={(item, index) => `${item.id || item.item_id || index}`}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[styles.gridContent, cartCount > 0 && styles.gridContentWithCart]}
          scrollEnabled={true}
          renderItem={({ item }) => {
            // Total quantity of this item in the (shared grocery) cart, matched
            // through the same helpers/keying the cart uses.
            const matchItem = matchShape(item);
            const itemCartQty = qtyOf(cartEntries, matchItem);
            const cartKey = findCartKey(cartEntries, matchItem);
            const cartEntry = cartKey
              ? cartEntries.find(e => e.cartKey === cartKey)
              : null;

            return (
              <FoodItemCard
                item={item}
                onAddPress={handleAddPress}
                onDetailsPress={setDetailItem}
                cartCount={itemCartQty}
                // Increment/decrement the exact stored line by its cartKey.
                onIncrement={(key) => key && increment(key)}
                onDecrement={(key) => key && decrement(key)}
                cartEntry={cartEntry}
                shopClosed={isShopInactive}
              />
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No items found</Text>
            </View>
          }
        />

        {/* Loading indicator */}
        {loading && (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading items...</Text>
          </View>
        )}

        {/* Menu floating button — opens a sheet listing this shop's item names */}
        <TouchableOpacity
          style={[styles.floatingMenuBtn, { bottom: insets.bottom + hp('3%') }]}
          activeOpacity={0.8}
          onPress={() => setMenuOpen(true)}
        >
          <Text style={styles.floatingMenuText}>Menu</Text>
        </TouchableOpacity>

        {/* Menu sheet: the shop's item names. Tap one to jump to it in the grid. */}
        <Modal
          visible={menuOpen}
          transparent
          animationType="slide"
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setMenuOpen(false)}
        >
          <TouchableOpacity
            style={styles.menuModalOverlay}
            activeOpacity={1}
            onPress={() => setMenuOpen(false)}
          >
            <View style={[styles.menuModalContent, { paddingBottom: insets.bottom + hp('3%') }]}>
              <View style={styles.menuModalHeader}>
                <Text style={styles.menuModalTitle}>Menu</Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => setMenuOpen(false)}>
                  <Text style={styles.menuModalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.menuModalList} showsVerticalScrollIndicator={false}>
                {items.length === 0 ? (
                  <Text style={styles.menuModalEmpty}>No items</Text>
                ) : (
                  items.map((it, index) => {
                    const q = it.quantities && it.quantities[0];
                    return (
                      <TouchableOpacity
                        key={idOf(it) || index}
                        style={styles.menuModalRow}
                        activeOpacity={0.7}
                        onPress={() => handleMenuItemPress(it)}
                      >
                        <Text style={styles.menuModalItemName} numberOfLines={1}>
                          {it.item_name}
                        </Text>
                        {q && (
                          <Text style={styles.menuModalItemPrice}>₹{q.selling_price}</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Cart Bar - shown at HomeScreen level for both tabs */}

        {/* Food cart / checkout — COMMENTED: Food items now use DailyNeedsCart */}
        {/* <FoodCart
          visible={showCart}
          onClose={() => setShowCart(false)}
          entries={cart}
          onInc={incrementQuantity}
          onDec={decrementQuantity}
          shop={foodCart.restaurant || shop}
          customer={customer}
          location={location}
          onAddMore={() => setShowCart(false)}
          onPlaced={() => foodCart.clear()}
          onNavigateToOrders={() => {
            setShowCart(false);
            onClose();
            // Navigation to OrdersScreen will happen at parent level via HomeScreen
          }}
          onNavigateToFood={() => {
            setShowCart(false);
            onClose();
            // Navigation to FoodScreen will happen at parent level via HomeScreen
          }}
        /> */}

        {/* Floating cart bar */}
        {cartCount > 0 && (
          <CartBar 
            entries={cartEntries} 
            count={cartCount} 
            total={cartTotal} 
            onPress={() => setCartOpen(true)}
            style={{ bottom: insets.bottom + hp('11%') }}
          />
        )}

        {itemModals}
      </View>
    </Modal>
  );
};

export default FoodShopItems;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ---- Hero Section with Image Background ----
  heroSection: {
    width: '100%',
    height: hp('22%'),
    position: 'relative',
    overflow: 'hidden',
  },
  heroBackground: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
  },
  heroOverlay: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('1.5%'),
    position: 'relative',
    zIndex: 10,
  },
  heroBackBtn: {
    paddingRight: 8,
  },
  heroBackIcon: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#ecececff',
  },
  heroShopNameHeader: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
    marginHorizontal: 12,
  },
  heroMoreBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('10%') / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroMoreIcon: {
    fontSize: 16,
    color: '#333333',
    fontWeight: '700',
  },
  heroBottomContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('0.8%'),
    marginBottom: hp('0.5%'),
  },
  heroMeta: {
    fontSize: 10,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  heroRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  heroRating: {
    fontSize: 11,
    color: '#FFD700',
    marginRight: 4,
  },
  heroRatingCount: {
    fontSize: 10,
    color: '#FFFFFF',
  },
  heroSearchBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: hp('4%'),
    justifyContent: 'center',
    marginTop: 3,
  },
  heroSearchInput: {
    fontSize: 12,
    color: '#333333',
    padding: 0,
  },

  // ---- Categories ----
  categoriesRow: {
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.5%'),
  },
  categoryChip: {
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('0.8%'),
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DADADA',
    backgroundColor: '#FFFFFF',
    marginRight: wp('2%'),
    alignSelf: 'flex-start',
  },
  categoryChipActive: {
    backgroundColor: '#FFF3E0',
    borderColor: '#EC7A1C',
  },
  categoryChipText: {
    fontSize: 12,
    color: '#666666',
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#EC7A1C',
    fontWeight: '700',
  },

  // Keep the horizontal category row at its content height instead of letting it
  // grow and push the grid down (RN horizontal-ScrollView quirk).
  categoriesScroll: {
    flexGrow: 0,
  },

  // ---- Items Grid ----
  // flex:1 so the grid fills the space below the categories and top-aligns its
  // rows — a single item then sits at the top instead of being pushed down.
  grid: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: 0,
    paddingVertical: hp('1%'),
    paddingBottom: hp('12%'),
  },
  // Extra bottom space so the last row clears the floating cart bar.
  gridContentWithCart: {
    paddingBottom: hp('22%'),
  },
  columnWrapper: {
    paddingHorizontal: wp('4%'),
    justifyContent: 'space-between',
    marginBottom: hp('1%'),
  },
  itemCard: {
    width: '48%',
    marginBottom: hp('1%'),
    marginRight: wp('2%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  itemImageWrap: {
    width: '100%',
    height: wp('32%'),
    backgroundColor: '#F5F5F5',
    position: 'relative',
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  vegBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('8%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartIcon: {
    width: wp('5%'),
    height: wp('5%'),
  },

  // Item info
  itemInfo: {
    padding: 10,
    flex: 1,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  itemDescription: {
    fontSize: 11,
    color: '#999999',
    marginBottom: 4,
    fontStyle: 'italic',
  },
  quantityInfo: {
    marginBottom: 6,
  },
  measurementType: {
    fontSize: 11,
    color: '#666666',
    fontWeight: '500',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  priceSection: {
    flex: 1,
  },
  priceStack: {
    flexDirection: 'column',
  },
  actualPrice: {
    fontSize: 10,
    color: '#999999',
    textDecorationLine: 'line-through',
    marginBottom: 2,
  },
  sellingPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  addBtn: {
    backgroundColor: '#EC7A1C',
    minWidth: 64,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Not orderable right now (item off / outside its window, or restaurant closed).
  addBtnDisabled: { backgroundColor: '#C9C9C9' },
  unavailableTag: { fontSize: 11, fontWeight: '700', color: '#C2410C', marginTop: 2 },
  quantityOptionDisabled: { opacity: 0.45 },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EC7A1C',
    borderRadius: 6,
    overflow: 'hidden',
  },
  qtyBtn: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
  },
  qtySign: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EC7A1C',
  },
  qtyValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EC7A1C',
    minWidth: 24,
    textAlign: 'center',
    paddingHorizontal: 4,
    backgroundColor: '#FFFFFF',
  },

  // Menu button on card
  menuBtn: {
    position: 'absolute',
    top: wp('24%'),
    right: 4,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIcon: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '700',
  },

  // ---- Quantity Selection Modal ----
  quantityModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  quantityModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
    maxHeight: hp('80%'),
  },
  quantityModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('2%'),
    paddingBottom: hp('1.5%'),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  quantityModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  quantityModalClose: {
    fontSize: 24,
    color: '#999999',
    fontWeight: '300',
  },
  quantityList: {
    marginBottom: hp('2%'),
    maxHeight: hp('50%'),
  },
  quantityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('2%'),
    marginBottom: hp('1%'),
    backgroundColor: '#F9F9F9',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#F0F0F0',
  },
  quantityOptionSelected: {
    backgroundColor: '#FFF3E0',
    borderColor: '#EC7A1C',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#DADADA',
    borderRadius: 6,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#EC7A1C',
    borderColor: '#EC7A1C',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  quantityOptionContent: {
    flex: 1,
  },
  quantityOptionMeasurement: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  quantityOptionPrices: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityOptionActualPrice: {
    fontSize: 11,
    color: '#999999',
    textDecorationLine: 'line-through',
    marginRight: 8,
  },
  quantityOptionDiscount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EC7A1C',
  },
  quantityOptionSellingPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    marginLeft: 12,
  },
  quantityModalAddBtn: {
    backgroundColor: '#EC7A1C',
    paddingVertical: hp('1.8%'),
    borderRadius: 10,
    alignItems: 'center',
  },
  quantityModalAddBtnDisabled: {
    backgroundColor: '#CCCCCC',
    opacity: 0.6,
  },
  quantityModalAddBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Restaurant Conflict Modal
  conflictModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  conflictModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: wp('6%'),
    paddingTop: hp('2.5%'),
    paddingBottom: hp('2%'),
    width: wp('85%'),
  },
  conflictModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
    textAlign: 'center',
  },
  conflictModalMessage: {
    fontSize: 14,
    color: '#666666',
    marginBottom: hp('2%'),
    textAlign: 'center',
    lineHeight: 20,
  },
  conflictModalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  conflictModalCancelBtn: {
    flex: 1,
    paddingVertical: hp('1.5%'),
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#EC7A1C',
    marginRight: 10,
    alignItems: 'center',
  },
  conflictModalCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EC7A1C',
  },
  conflictModalConfirmBtn: {
    flex: 1,
    paddingVertical: hp('1.5%'),
    borderRadius: 10,
    backgroundColor: '#EC7A1C',
    alignItems: 'center',
  },
  conflictModalConfirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: hp('40%'),
  },
  emptyText: {
    fontSize: 14,
    color: '#888888',
  },

  // Loading
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#FFFFFF',
  },

  // Floating menu button
  floatingMenuBtn: {
    position: 'absolute',
    bottom: hp('3%'),
    right: wp('4%'),
    backgroundColor: '#EC7A1C',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.2%'),
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  floatingMenuText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // ---- Menu (item names) bottom sheet ----
  menuModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  menuModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
    maxHeight: hp('65%'),
  },
  menuModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('1.5%'),
    paddingBottom: hp('1.2%'),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  menuModalTitle: {
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  menuModalClose: {
    fontSize: wp('5.5%'),
    color: '#999999',
    fontWeight: '300',
  },
  menuModalList: {
    maxHeight: hp('50%'),
  },
  menuModalEmpty: {
    fontSize: wp('3.4%'),
    color: '#888888',
    textAlign: 'center',
    paddingVertical: hp('2%'),
  },
  menuModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('1.4%'),
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  menuModalItemName: {
    flex: 1,
    fontSize: wp('3.6%'),
    fontWeight: '600',
    color: '#1A1A1A',
    marginRight: wp('3%'),
  },
  menuModalItemPrice: {
    fontSize: wp('3.6%'),
    fontWeight: '700',
    color: '#EC7A1C',
  },
});
