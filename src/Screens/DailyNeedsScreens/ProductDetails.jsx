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
import CartBar from '../../components/CartBar';
import { openCartFromDetails } from '../../utils/openCartFromDetails';
import { cartKeyOf, qtyOf, findCartKey } from '../../utils/groceryCart';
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
const vegIcon = require('../../assets/icons/veg.png');
const nonVegIcon = require('../../assets/icons/nonVeg.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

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

const RelatedCard = ({ item, qty = 0, onAdd, onDec, onPress, wishlistSource = {} }) => (
  <TouchableOpacity style={styles.relCard} activeOpacity={0.85} onPress={onPress}>
    <View style={[styles.relImage, { backgroundColor: item.tint }]}>
      <Image source={item.image} style={styles.relImageInner} resizeMode="cover" />

      <WishlistHeart
        entry={toWishlistEntry(item, wishlistSource)}
        buttonStyle={styles.relWishlist}
        iconStyle={styles.relWishlistIcon}
      />

      <View style={styles.relRating}>
        <Text style={styles.relRatingStar}>★</Text>
        <Text style={styles.relRatingText}>{item.rating.toFixed(1)}</Text>
      </View>

      <View style={styles.relAddWrap}>
        {qty > 0 ? (
          <View style={styles.relStepper}>
            <TouchableOpacity style={styles.relStepBtn} activeOpacity={0.7} onPress={(e) => {
              e.stopPropagation();
              onDec && onDec(item.id);
            }}>
              <Text style={styles.relStepSign}>−</Text>
            </TouchableOpacity>
            <Text style={styles.relStepQty}>{qty}</Text>
            <TouchableOpacity style={styles.relStepBtn} activeOpacity={0.7} disabled={isItemUnavailable(item)} onPress={(e) => {
              e.stopPropagation();
              onAdd && onAdd(item);
            }}>
              <Text style={styles.relStepSign}>＋</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.relAddBtn, isItemUnavailable(item) && styles.addToCartBtnDisabled]}
            activeOpacity={0.8}
            disabled={isItemUnavailable(item)}
            onPress={(e) => {
              e.stopPropagation();
              onAdd && onAdd(item);
            }}>
            <Text style={styles.relAddText}>ADD</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>

    <Text style={styles.relName} numberOfLines={1}>{item.name}</Text>
    <View style={styles.relPriceLine}>
      <Text style={styles.relPrice}>₹{item.price}</Text>
      <Text style={styles.relMrp}>MRP ₹{item.mrp}</Text>
    </View>
    <Text style={styles.relOff}>{item.off}% OFF</Text>
  </TouchableOpacity>
);

const ProductDetails = ({ visible, onClose, product, related = [], wishlistSource = {}, cart = {}, onAdd, onDec, onAddVariant, onRemove, onOpen, shopStatusMap = {}, cartEntries = [], cartCount = 0, cartTotal = 0, onCartPress = () => {} }) => {
  const insets = useSafeAreaInsets();
  // Height of the bottom add-to-cart bar, so the floating cart bar can sit just
  // above it (instead of overlapping it) and the scroll content can clear both.
  const [bottomBarH, setBottomBarH] = useState(0);

  // Check if product's shop is inactive
  const shopId = product ? String(product.shop_id || '0') : null;
  const isShopInactive = shopId && shopStatusMap[shopId] !== undefined ? !shopStatusMap[shopId].is_active : false;

  // Quantity variants (e.g. 500 g / 1 kg / 2 kg). Grouped items carry them in
  // `quantities`; selecting a chip drives the price, pack size and cart line.
  const variants = Array.isArray(product?.quantities) ? product.quantities : [];
  const hasVariants = variants.length > 1;
  const [selectedVariant, setSelectedVariant] = useState(null);
  useEffect(() => {
    if (variants.length <= 1) {
      setSelectedVariant(null);
      return;
    }
    // Open on the size that's already in the cart (if any), so the stepper shows
    // the added quantity and the right chip is highlighted; else the first size.
    const inCart = variants.find(v => (cart[cartKeyOf(product, v)]?.qty || 0) > 0);
    setSelectedVariant(inCart || firstAvailableVariant(product) || variants[0]);
    // Reset the selection whenever a different product opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (!product) return null;

  const qtyByKey = id => (cart[id] ? cart[id].qty : 0);

  // Active display values come from the chosen variant (multi-quantity) or the
  // product itself (single). The cart line is keyed through the shared helper so
  // the "added" state here matches every other screen (`${base}::${variantId}`).
  const activePrice = selectedVariant ? Number(selectedVariant.selling_price) || 0 : product.price;
  const activeMrp = selectedVariant
    ? (selectedVariant.actual_price != null ? Number(selectedVariant.actual_price) : null)
    : product.mrp;
  const activeOff = selectedVariant ? Number(selectedVariant.discount_percentage) || 0 : product.off;
  const activeSize = selectedVariant ? selectedVariant.measurement_type : product.sub;
  const variantKey = cartKeyOf(product, hasVariants ? selectedVariant : null);
  const productQty = qtyByKey(variantKey);
  // The chosen size (or the product) is switched off / outside its window.
  const selectionUnavailable = hasVariants
    ? !selectedVariant || !isVariantAvailable(selectedVariant)
    : isItemUnavailable(product);
  const addBlocked = isShopInactive || selectionUnavailable;

  // Add / remove the currently selected variant (or the plain product).
  const handleAdd = () => {
    if (addBlocked) return; // shop closed or selection unavailable
    if (hasVariants && selectedVariant) onAddVariant && onAddVariant(product, selectedVariant);
    else onAdd && onAdd(product);
  };
  const handleDec = () => onDec && onDec(variantKey);

  const description = product.description || 'No description available for this product.';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 8, paddingBottom: bottomBarH + (cartCount > 0 ? hp('9%') : hp('2%')) }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero image with floating back + wishlist buttons (no header bar) */}
          <View style={[styles.hero, { backgroundColor: product.tint || '#F2F2F2' }]}>
            <Image source={product.image} style={styles.heroImg} resizeMode="cover" />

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
              entry={toWishlistEntry(product, wishlistSource)}
              buttonStyle={[styles.heroBtn, styles.heroHeart]}
              iconStyle={styles.heroHeartIcon}
            />
          </View>

          {/* Title + rating */}
          <View style={styles.titleRow}>
            <Text style={styles.name}>{product.name}</Text>
            <Image
              source={product.veg === false ? nonVegIcon : vegIcon}
              style={styles.vegIcon}
              resizeMode="contain"
            />
          </View>
          <View style={styles.ratingRow}>
            <Stars rating={product.rating || 4} />
            {!!product.ratingCount && (
              <Text style={styles.ratingCount}>({product.ratingCount})</Text>
            )}
          </View>

          {/* Quantity variants (chips) — only when the item has more than one;
              otherwise just the single pack size. */}
          {hasVariants ? (
            <View style={styles.variantChips}>
              {variants.map(q => {
                const selected = selectedVariant?.id === q.id;
                const available = isVariantAvailable(q);
                return (
                  <TouchableOpacity
                    key={q.id}
                    style={[styles.variantChip, selected && styles.variantChipSelected, !available && styles.variantChipDisabled]}
                    activeOpacity={0.8}
                    // Sizes that are switched off / outside their window can't be picked.
                    disabled={!available}
                    onPress={() => setSelectedVariant(q)}
                  >
                    <Text style={[styles.variantChipText, selected && styles.variantChipTextSelected]}>
                      {q.measurement_type}
                      {!available ? ` · ${UNAVAILABLE_LABEL}` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            !!activeSize && <Text style={styles.packSize}>{activeSize}</Text>
          )}

          {/* Price */}
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{activePrice}</Text>
            {!!activeMrp && <Text style={styles.mrp}>MRP ₹{activeMrp.toLocaleString('en-IN')}</Text>}
            {!!activeOff && <Text style={styles.off}>{activeOff}% OFF</Text>}
          </View>

          {/* Description */}
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.description}>{description}</Text>

          {/* People also Bought — sibling items in the same subcategory (dynamic). */}
          {related.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>People also Bought</Text>
              <View style={styles.relGrid}>
                {related.map(item => (
                  <RelatedCard
                    key={item.id}
                    item={item}
                    qty={qtyOf(cart, item)}
                    onAdd={onAdd}
                    onDec={() => {
                      const k = findCartKey(cart, item);
                      if (k) onDec && onDec(k);
                    }}
                    onPress={() => onOpen && onOpen(item)}
                    wishlistSource={wishlistSource}
                  />
                ))}
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom add-to-cart bar */}
        <View
          style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}
          onLayout={e => setBottomBarH(e.nativeEvent.layout.height)}
        >
          <View style={styles.bottomInfo}>
            {!!activeSize && <Text style={styles.bottomSize}>{activeSize}</Text>}
            <Text style={styles.bottomPrice}>
              ₹{activePrice}
              {!!activeMrp && <Text style={styles.bottomMrp}>  MRP ₹{activeMrp.toLocaleString('en-IN')}</Text>}
            </Text>
            <Text style={styles.bottomTax}>Inclusive of all taxes</Text>
          </View>

          {productQty > 0 ? (
            <View style={[styles.bottomStepper, isShopInactive && styles.bottomStepperDisabled]}>
              <TouchableOpacity style={styles.bottomStepBtn} activeOpacity={0.8} onPress={handleDec} disabled={isShopInactive}>
                <Text style={[styles.bottomStepSign, isShopInactive && styles.bottomStepSignDisabled]}>−</Text>
              </TouchableOpacity>
              <Text style={[styles.bottomStepQty, isShopInactive && styles.bottomStepQtyDisabled]}>{productQty}</Text>
              <TouchableOpacity style={styles.bottomStepBtn} activeOpacity={0.8} onPress={handleAdd} disabled={addBlocked}>
                <Text style={[styles.bottomStepSign, addBlocked && styles.bottomStepSignDisabled]}>＋</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.addToCartBtn, addBlocked && styles.addToCartBtnDisabled]}
              activeOpacity={addBlocked ? 0.5 : 0.9}
              onPress={handleAdd}
              disabled={addBlocked}
            >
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

export default ProductDetails;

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
    tintColor: TEAL,
  },
  heroHeartIcon: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: TEAL,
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
  vegIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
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
  ratingCount: {
    fontSize: 12,
    color: '#888888',
    marginLeft: 6,
  },
  packSize: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '600',
    marginTop: 10,
  },

  // ---- Quantity variant chips ----
  variantChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
  },
  variantChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
    marginRight: 10,
    marginBottom: 8,
  },
  variantChipSelected: {
    borderColor: TEAL,
    backgroundColor: '#E6F4F8',
  },
  variantChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555555',
  },
  variantChipTextSelected: {
    color: TEAL,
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
    color: TEAL,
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

  // ---- People also Bought (2-col grid) ----
  relGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  relCard: {
    width: '48%',
    marginBottom: 16,
  },
  relImage: {
    width: '100%',
    height: wp('38%'),
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  relImageInner: {
    width: '100%',
    height: '100%',
  },
  relWishlist: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  relWishlistIcon: {
    width: wp('4%'),
    height: wp('4%'),
    tintColor: '#9E9E9E',
  },
  relRating: {
    position: 'absolute',
    left: wp('1%'),
    bottom: hp('0.5%'),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: wp('1.6%'),
    paddingHorizontal: wp('1.2%'),
    paddingVertical: hp('0.15%'),
  },
  relRatingStar: {
    fontSize: wp('2.8%'),
    color: '#2E7D32',
    marginRight: wp('0.4%'),
  },
  relRatingText: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
    color: '#2E7D32',
  },
  relAddWrap: {
    position: 'absolute',
    right: wp('1%'),
    bottom: hp('0.5%'),
  },
  relAddBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('1.8%'),
    minWidth: wp('15%'),
    alignItems: 'center',
    paddingHorizontal: wp('3.5%'),
    paddingVertical: hp('0.7%'),
    backgroundColor: '#FFFFFF',
  },
  relAddText: {
    fontSize: wp('3.2%'),
    fontWeight: '700',
    color: GREEN,
  },
  relStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('1.6%'),
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  relStepBtn: {
    paddingHorizontal: wp('2.4%'),
    paddingVertical: hp('0.5%'),
  },
  relStepSign: {
    fontSize: wp('3.6%'),
    fontWeight: '700',
    color: GREEN,
  },
  relStepQty: {
    minWidth: wp('5%'),
    textAlign: 'center',
    fontSize: wp('3.2%'),
    fontWeight: '700',
    color: GREEN,
  },
  relName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1A1A1A',
    marginTop: 7,
  },
  relPriceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  relPrice: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  relMrp: {
    fontSize: 11,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 3,
  },
  relOff: {
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
    marginTop: 1,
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
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingHorizontal: wp('9%'),
    paddingVertical: 14,
  },
  addToCartBtnDisabled: {
    backgroundColor: '#CCCCCC',
  },
  variantChipDisabled: { opacity: 0.45 },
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
    backgroundColor: TEAL,
    borderRadius: 12,
    overflow: 'hidden',
  },
  bottomStepperDisabled: {
    opacity: 0.5,
  },
  bottomStepBtn: {
    paddingHorizontal: wp('5%'),
    paddingVertical: 12,
  },
  bottomStepBtnDisabled: {
    opacity: 0.5,
  },
  bottomStepSign: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  bottomStepSignDisabled: {
    opacity: 0.6,
  },
  bottomStepQty: {
    minWidth: wp('8%'),
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bottomStepQtyDisabled: {
    opacity: 0.6,
  },
});
