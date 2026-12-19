import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { qtyOf, findCartKey, baseIdOf } from '../../utils/groceryCart';
import CartBar from '../../components/CartBar';
import { openCartFromDetails } from '../../utils/openCartFromDetails';
import VegIndicator from '../../components/VegIndicator';
import {
  isItemUnavailable,
  isVariantAvailable,
  firstAvailableVariant,
  UNAVAILABLE_LABEL,
} from '../../utils/availability';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const backIcon = require('../../assets/icons/back.png');
const defaultItemImage = require('../../assets/foodOnboarding.png');

const ORANGE = '#EC7A1C';
const GREEN = '#2E8B4A';
const TEAL = '#0E7C9D';

const Stars = ({ rating }) => {
  const filled = Math.round(rating);
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map(n => (
        <Text key={n} style={[styles.star, n <= filled ? styles.starOn : styles.starOff]}>
          ★
        </Text>
      ))}
    </View>
  );
};

// A compact card for the "Add More" rail (other items from the same shop). Tapping
// the card body switches the details view to that item; ADD / the stepper edit the
// shared cart (keyed the same way as the main item, via qtyOf/findCartKey).
const AddMoreItemCard = ({ it, cart, onAdd, onDec, onSelect }) => {
  const [imgErr, setImgErr] = useState(false);
  const q = Array.isArray(it.quantities) && it.quantities[0] ? it.quantities[0] : null;
  const price = q ? Number(q.selling_price) || 0 : Number(it.selling_price) || 0;
  const match = { ...it, item_id: it.item_id || it.id, item_name: it.item_name || it.name };
  const qty = qtyOf(cart, match);
  const key = findCartKey(cart, match);
  const img =
    it.item_image && typeof it.item_image === 'string'
      ? { uri: it.item_image }
      : it.item_image || defaultItemImage;

  return (
    <TouchableOpacity
      style={styles.moreCard}
      activeOpacity={0.85}
      onPress={() => onSelect && onSelect(it)}
    >
      <View style={styles.moreImgWrap}>
        <Image
          source={!imgErr ? img : defaultItemImage}
          style={styles.moreImg}
          resizeMode="cover"
          onError={() => setImgErr(true)}
        />
        <VegIndicator filterOne={it.filter_one} size={12} style={styles.moreVeg} />
      </View>
      <Text style={styles.moreName} numberOfLines={1}>
        {it.item_name || it.name}
      </Text>
      <View style={styles.moreBottom}>
        <Text style={styles.morePrice}>₹{price}</Text>
        {qty > 0 ? (
          <View style={styles.moreStepper}>
            <TouchableOpacity
              style={styles.moreStepBtn}
              activeOpacity={0.7}
              onPress={() => key && onDec && onDec(key)}
            >
              <Text style={styles.moreStepSign}>−</Text>
            </TouchableOpacity>
            <Text style={styles.moreStepQty}>{qty}</Text>
            <TouchableOpacity
              style={styles.moreStepBtn}
              activeOpacity={0.7}
              disabled={isItemUnavailable(it)}
              onPress={() => onAdd && onAdd(it)}
            >
              <Text style={styles.moreStepSign}>＋</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.moreAddBtn, isItemUnavailable(it) && styles.addToCartBtnDisabled]}
            activeOpacity={0.8}
            disabled={isItemUnavailable(it)}
            onPress={() => onAdd && onAdd(it)}
          >
            <Text style={styles.moreAddText}>ADD</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const FoodItemDetails = ({
  visible,
  onClose,
  item,
  cart = {},
  onAdd,
  onDec,
  wishlistSource = {},
  shopStatusMap = {},
  cartEntries = [],
  cartCount = 0,
  cartTotal = 0,
  onCartPress = () => {},
  // All items of the current shop/restaurant, for the "Add More" rail. onSelectItem
  // switches the details view to a tapped item.
  shopItems = [],
  onSelectItem,
}) => {
  const insets = useSafeAreaInsets();
  const [selectedVariant, setSelectedVariant] = useState(null);
  // Height of the bottom add-to-cart bar, so the floating cart bar sits above it
  // (not overlapping it or the device nav bar) and the scroll clears both.
  const [bottomBarH, setBottomBarH] = useState(0);

  // When the viewed item changes (e.g. tapping an "Add More" card), drop any
  // variant chosen for the previous item so price/size reset to the new default.
  useEffect(() => {
    setSelectedVariant(null);
  }, [item?.item_id, item?.id]);

  if (!item) return null;

  // Check if product's shop is inactive
  const shopId = item ? String(item.shop_id || '0') : null;
  const isShopInactive = shopId && shopStatusMap[shopId] !== undefined ? !shopStatusMap[shopId].is_active : false;

  const variants = Array.isArray(item.quantities) ? item.quantities : [];
  const defaultVariant = firstAvailableVariant(item) || (variants.length > 0 ? variants[0] : null);
  // No size can be ordered (switched off / outside its window, or shop closed).
  const itemUnavailable = isItemUnavailable(item);
  const addBlocked = isShopInactive || itemUnavailable;
  const variant = selectedVariant || defaultVariant;

  const price = variant ? Number(variant.selling_price) || 0 : 0;
  const mrp = variant ? Number(variant.actual_price) || price : 0;
  const discount = variant ? Number(variant.discount_percentage) || 0 : 0;

  // Find this item in the cart. Food items live in the shared GROCERY cart and
  // are stored with item_id = item_id||id, so match through the same helpers/keying.
  const matchItem = {
    ...item,
    item_id: item.item_id || item.id,
    item_name: item.item_name || item.name,
  };
  const cartQty = qtyOf(cart, matchItem);
  const cartKey = findCartKey(cart, matchItem);
  const cartEntry = Array.isArray(cart)
    ? cart.find(e => e.cartKey === cartKey) || null
    : null;
  
  // Generate a tint color if not provided
  const colors = ['#E8F4F8', '#FFF5E6', '#F0F5E8', '#F8E8F4'];
  const tintColor = item.tint || colors[Math.floor(Math.random() * colors.length)];

  const handleAddToCart = () => {
    if (addBlocked) return; // shop closed or no orderable size
    // Pass the original item with quantities intact, so FoodShopItems.handleAddPress works correctly
    onAdd && onAdd(item);
    // Don't close - keep modal open so user sees quantity stepper appear
  };

  const handleIncrement = () => {
    if (addBlocked) return; // shop closed or no orderable size
    if (cartQty > 0 && cartEntry) {
      // Call onAdd again to increment the quantity
      onAdd && onAdd(item);
    }
  };

  const handleDecrement = () => {
    if (cartQty > 0 && cartEntry) {
      // Use the cartKey from the entry to decrement
      onDec && onDec(cartEntry.cartKey);
    }
  };

  const description = item.item_description || 'No description available for this item.';

  // Other items from the same shop/restaurant, for the "Add More" rail. Food items
  // carry no top-level id (identity is the name), so match via the shared baseIdOf
  // rather than item_id/id — otherwise every item resolves to '' and gets excluded.
  const currentBaseId = baseIdOf(item);
  const moreItems = (Array.isArray(shopItems) ? shopItems : []).filter(it => {
    const id = baseIdOf(it);
    return id && id !== currentBaseId;
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 8, paddingBottom: bottomBarH + (cartCount > 0 ? hp('9%') : hp('2%')) }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero image with floating back + wishlist buttons */}
          <View style={[styles.hero, { backgroundColor: tintColor }]}>
            <Image
              source={
                item.item_image && typeof item.item_image === 'string'
                  ? { uri: item.item_image }
                  : item.item_image || defaultItemImage
              }
              style={styles.heroImg}
              resizeMode="cover"
            />

            {isShopInactive && (
              <View style={styles.shopClosedOverlay}>
                <Text style={styles.shopClosedOverlayText}>{UNAVAILABLE_LABEL}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.heroBtn, styles.heroBack]}
              activeOpacity={0.7}
              onPress={onClose}
            >
              <Image source={backIcon} style={styles.heroBackIcon} resizeMode="contain" />
            </TouchableOpacity>

            <WishlistHeart
              entry={toWishlistEntry(item, wishlistSource)}
              buttonStyle={[styles.heroBtn, styles.heroHeart]}
              iconStyle={styles.heroHeartIcon}
            />
          </View>

          {/* Title + rating */}
          <View style={styles.titleRow}>
            <VegIndicator filterOne={item.filter_one} size={16} style={styles.vegMarker} />
            <Text style={styles.name}>{item.item_name}</Text>
          </View>
          <View style={styles.ratingRow}>
            <Stars rating={item.rating ? Number(item.rating) : 4} />
          </View>

          {/* Price */}
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{price}</Text>
            {mrp > price && <Text style={styles.mrp}>MRP ₹{mrp}</Text>}
            {discount > 0 && <Text style={styles.off}>{discount}% OFF</Text>}
          </View>

          {/* Description */}
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.description}>{description}</Text>

          {/* Add More — remaining items from this shop / restaurant */}
          {moreItems.length > 0 && (
            <View style={styles.moreSection}>
              <Text style={styles.sectionTitle}>Add More</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.moreRail}
              >
                {moreItems.map(it => (
                  <AddMoreItemCard
                    key={baseIdOf(it)}
                    it={it}
                    cart={cart}
                    onAdd={onAdd}
                    onDec={onDec}
                    onSelect={onSelectItem}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {/* Variants Selection */}
          {variants.length > 1 && (
            <View style={styles.variantsSection}>
              <Text style={styles.sectionTitle}>Choose Size</Text>
              <View style={styles.variantsGrid}>
                {variants.map((v, idx) => {
                  const isSelected = selectedVariant === v;
                  const available = isVariantAvailable(v);
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.variantOption, isSelected && styles.variantOptionActive, !available && styles.variantOptionDisabled]}
                      activeOpacity={0.8}
                      // Sizes that are switched off / outside their window can't be picked.
                      disabled={!available}
                      onPress={() => setSelectedVariant(v)}
                    >
                      <Text
                        style={[
                          styles.variantText,
                          isSelected && styles.variantTextActive,
                        ]}
                      >
                        {v.measurement_type}
                        {!available ? ` · ${UNAVAILABLE_LABEL}` : ''}
                      </Text>
                      <Text
                        style={[
                          styles.variantPrice,
                          isSelected && styles.variantPriceActive,
                        ]}
                      >
                        ₹{Number(v.selling_price) || 0}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom add-to-cart bar */}
        <View
          style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}
          onLayout={e => setBottomBarH(e.nativeEvent.layout.height)}
        >
          <View style={styles.bottomInfo}>
            {variant && <Text style={styles.bottomSize}>{variant.measurement_type}</Text>}
            <Text style={styles.bottomPrice}>
              ₹{price}
              {mrp > price && <Text style={styles.bottomMrp}>  MRP ₹{mrp}</Text>}
            </Text>
            <Text style={styles.bottomTax}>Inclusive of all taxes</Text>
          </View>

          {cartQty > 0 ? (
            <View style={styles.bottomStepper}>
              <TouchableOpacity style={styles.bottomStepBtn} activeOpacity={0.8} onPress={handleDecrement} disabled={isShopInactive}>
                <Text style={[styles.bottomStepSign, isShopInactive && styles.bottomStepSignDisabled]}>−</Text>
              </TouchableOpacity>
              <Text style={[styles.bottomStepQty, isShopInactive && styles.bottomStepQtyDisabled]}>{cartQty}</Text>
              <TouchableOpacity style={styles.bottomStepBtn} activeOpacity={0.8} onPress={handleIncrement} disabled={addBlocked}>
                <Text style={[styles.bottomStepSign, addBlocked && styles.bottomStepSignDisabled]}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={[styles.addToCartBtn, addBlocked && styles.addToCartBtnDisabled]} activeOpacity={addBlocked ? 0.5 : 0.9} onPress={handleAddToCart} disabled={addBlocked}>
              <Text style={[styles.addToCartText, addBlocked && styles.addToCartTextDisabled]}>
                {addBlocked ? UNAVAILABLE_LABEL : 'Add to cart'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Floating cart bar */}
        {cartCount > 0 && (
          <CartBar
            entries={cartEntries}
            count={cartCount}
            total={cartTotal}
            onPress={() => openCartFromDetails(onClose, onCartPress)}
            hasBottomTab={false}
            style={{ bottom: bottomBarH + hp('1.5%') }}
          />
        )}
      </View>
    </Modal>
  );
};

export default FoodItemDetails;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },

  // ---- Floating buttons over the hero image ----
  heroBtn: {
    position: 'absolute',
    top: 10,
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  heroBack: {
    left: 10,
  },
  heroHeart: {
    right: 10,
  },
  heroBackIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: ORANGE,
  },
  heroHeartIcon: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: ORANGE,
  },

  // ---- Scroll ----
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: wp('4%'),
    paddingBottom: hp('16%'),
  },

  // ---- Hero ----
  hero: {
    width: '100%',
    height: wp('60%'),
    borderRadius: 16,
    overflow: 'hidden',
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  shopClosedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shopClosedOverlayText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },

  // ---- Title / rating ----
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  vegMarker: {
    marginRight: 8,
  },
  name: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: '#1A1A1A',
    marginRight: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  stars: {
    flexDirection: 'row',
  },
  star: {
    fontSize: 15,
    marginRight: 1,
  },
  starOn: {
    color: '#F5A623',
  },
  starOff: {
    color: '#D9D9D9',
  },

  // ---- Price ----
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 22,
    fontWeight: '800',
    color: ORANGE,
  },
  mrp: {
    fontSize: 13,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 8,
  },
  off: {
    fontSize: 13,
    fontWeight: '700',
    color: GREEN,
    marginLeft: 8,
  },

  // ---- Sections ----
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 20,
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
    color: '#666666',
  },

  // ---- Add More rail ----
  moreSection: { marginTop: 20 },
  moreRail: { paddingVertical: 4, paddingRight: wp('4%') },
  moreCard: {
    width: wp('40%'),
    marginRight: wp('3%'),
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    padding: 8,
  },
  moreImgWrap: {
    width: '100%',
    height: wp('30%'),
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
    position: 'relative',
  },
  moreImg: { width: '100%', height: '100%' },
  moreVeg: { position: 'absolute', top: 4, left: 4 },
  moreName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 8,
  },
  moreBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  morePrice: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  moreAddBtn: {
    borderWidth: 1,
    borderColor: ORANGE,
    borderRadius: 8,
    minWidth: 60,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#FFF3E9',
  },
  moreAddText: { fontSize: 13, fontWeight: '700', color: ORANGE },
  moreStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ORANGE,
    borderRadius: 8,
    backgroundColor: '#FFF3E9',
  },
  moreStepBtn: { paddingHorizontal: 10, paddingVertical: 5 },
  moreStepSign: { fontSize: 15, fontWeight: '700', color: ORANGE },
  moreStepQty: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    minWidth: 16,
    textAlign: 'center',
  },

  // ---- Quantity variant chips ----
  variantsSection: {
    marginTop: 20,
  },
  variantsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  variantOption: {
    flex: 1,
    minWidth: '45%',
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  variantOptionActive: {
    borderColor: ORANGE,
    backgroundColor: '#FFF5E6',
  },
  variantText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666666',
  },
  variantTextActive: {
    color: ORANGE,
    fontWeight: '700',
  },
  variantPrice: {
    fontSize: 12,
    color: '#999999',
    marginTop: 4,
  },
  variantPriceActive: {
    color: ORANGE,
    fontWeight: '700',
  },

  // ---- Bottom bar ----
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('4%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 10,
  },
  bottomInfo: {
    flex: 1,
  },
  bottomSize: {
    fontSize: 12,
    color: '#888888',
  },
  bottomPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
    marginTop: 2,
  },
  bottomMrp: {
    fontSize: 12,
    fontWeight: '400',
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
  },
  bottomTax: {
    fontSize: 10,
    color: '#AAAAAA',
    marginTop: 2,
  },
  addToCartBtn: {
    backgroundColor: ORANGE,
    borderRadius: 12,
    paddingHorizontal: wp('9%'),
    paddingVertical: 14,
  },
  addToCartBtnDisabled: {
    backgroundColor: '#CCCCCC',
  },
  variantOptionDisabled: { opacity: 0.45 },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  addToCartTextDisabled: {
    color: '#999999',
  },
  bottomStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ORANGE,
    borderRadius: 12,
    overflow: 'hidden',
  },
  bottomStepBtn: {
    paddingHorizontal: wp('5%'),
    paddingVertical: 12,
  },
  bottomStepSign: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  bottomStepSignDisabled: {
    opacity: 0.5,
  },
  bottomStepQty: {
    minWidth: wp('8%'),
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bottomStepQtyDisabled: {
    opacity: 0.5,
  },
});
