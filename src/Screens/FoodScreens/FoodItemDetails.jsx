import React, { useState } from 'react';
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
import { qtyOf, findCartKey } from '../../utils/groceryCart';
import CartBar from '../../components/CartBar';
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
}) => {
  const insets = useSafeAreaInsets();
  const [selectedVariant, setSelectedVariant] = useState(null);
  // Height of the bottom add-to-cart bar, so the floating cart bar sits above it
  // (not overlapping it or the device nav bar) and the scroll clears both.
  const [bottomBarH, setBottomBarH] = useState(0);

  if (!item) return null;

  // Check if product's shop is inactive
  const shopId = item ? String(item.shop_id || '0') : null;
  const isShopInactive = shopId && shopStatusMap[shopId] !== undefined ? !shopStatusMap[shopId].is_active : false;

  const variants = Array.isArray(item.quantities) ? item.quantities : [];
  const defaultVariant = variants.length > 0 ? variants[0] : null;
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
    if (isShopInactive) return; // Don't add if shop is closed
    // Pass the original item with quantities intact, so FoodShopItems.handleAddPress works correctly
    onAdd && onAdd(item);
    // Don't close - keep modal open so user sees quantity stepper appear
  };

  const handleIncrement = () => {
    if (isShopInactive) return; // Don't increment if shop is closed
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
                <Text style={styles.shopClosedOverlayText}>Shop Closed</Text>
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

          {/* Variants Selection */}
          {variants.length > 1 && (
            <View style={styles.variantsSection}>
              <Text style={styles.sectionTitle}>Choose Size</Text>
              <View style={styles.variantsGrid}>
                {variants.map((v, idx) => {
                  const isSelected = selectedVariant === v;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.variantOption, isSelected && styles.variantOptionActive]}
                      activeOpacity={0.8}
                      onPress={() => setSelectedVariant(v)}
                    >
                      <Text
                        style={[
                          styles.variantText,
                          isSelected && styles.variantTextActive,
                        ]}
                      >
                        {v.measurement_type}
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
              <TouchableOpacity style={styles.bottomStepBtn} activeOpacity={0.8} onPress={handleIncrement} disabled={isShopInactive}>
                <Text style={[styles.bottomStepSign, isShopInactive && styles.bottomStepSignDisabled]}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={[styles.addToCartBtn, isShopInactive && styles.addToCartBtnDisabled]} activeOpacity={isShopInactive ? 0.5 : 0.9} onPress={handleAddToCart} disabled={isShopInactive}>
              <Text style={[styles.addToCartText, isShopInactive && styles.addToCartTextDisabled]}>
                {isShopInactive ? 'Closed' : 'Add to cart'}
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
            onPress={onCartPress}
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
    backgroundColor: '#FFFFFF',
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
