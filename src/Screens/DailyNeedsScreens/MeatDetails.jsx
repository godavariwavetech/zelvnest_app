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
import CartBar from '../../components/CartBar';
import { openCartFromDetails } from '../../utils/openCartFromDetails';
import { isItemUnavailable, UNAVAILABLE_LABEL } from '../../utils/availability';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const backIcon = require('../../assets/icons/back.png');
const saveIcon = require('../../assets/icons/heart.png');

const TEAL = '#0E7C9D';

const DEFAULT_DESC =
  'A premium cut with equal-sized, tender pieces for uniform cooking and the juiciest bites. Fresh, meaty and perfect for a family of 4.';

const money = n =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const MeatDetails = ({ visible, onClose, product, onAdd, onDec, currentQty = 0, shopStatusMap = {}, cartEntries = [], cartCount = 0, cartTotal = 0, onCartPress = () => {} }) => {
  const insets = useSafeAreaInsets();
  const [qty, setQty] = useState(0);
  const [bottomBarH, setBottomBarH] = useState(0);

  // Check if product's shop is inactive
  const shopId = product ? String(product.shop_id || '0') : null;
  const isShopInactive = shopId && shopStatusMap[shopId] !== undefined ? !shopStatusMap[shopId].is_active : false;
  // Switched off in the dashboard / outside its time window (or its shop is closed).
  const itemUnavailable = !!product && isItemUnavailable(product);
  const addBlocked = isShopInactive || itemUnavailable;

  // Sync qty with currentQty when modal becomes visible or product changes
  useEffect(() => {
    if (visible) {
      setQty(currentQty);
    }
  }, [visible, currentQty]);

  // Get the single quantity from the product
  const quantity = product?.quantities?.[0] || {};
  const price = Number(quantity.selling_price) || Number(product?.price) || 313;
  const mrp = Number(quantity.actual_price) || price * 2;

  const name = product?.name || 'Meat Product';
  const description = product?.description || product?.item_description || DEFAULT_DESC;

  const handleAdd = () => {
    if (addBlocked) return; // shop closed or item unavailable
    if (onAdd && product) {
      onAdd({
        ...product,
        id: product.id,
        name: name,
        price,
        mrp,
        size: quantity.measurement_type || 'Standard',
        quantity: quantity.measurement_type || 'Standard',
        category: 'Meat',
      });
      setQty(qty + 1); // Increment quantity
    }
  };

  const handleIncrease = () => {
    if (addBlocked) return; // shop closed or item unavailable
    setQty(qty + 1);
    if (onAdd && product) {
      onAdd({
        ...product,
        id: product.id,
        name: name,
        price,
        mrp,
        size: quantity.measurement_type || 'Standard',
        quantity: quantity.measurement_type || 'Standard',
        category: 'Meat',
      });
    }
  };

  const handleDecrease = () => {
    if (qty > 0) {
      setQty(qty - 1);
      if (onDec && product) {
        onDec(product.id);
      }
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomBarH + (cartCount > 0 ? hp('9%') : hp('2%')) }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Product image */}
          <View style={[styles.imageWrap, { marginTop: insets.top + 10 }]}>
            <Image source={product?.image} style={styles.image} resizeMode="cover" />

            {isShopInactive && (
              <View style={styles.shopClosedOverlay}>
                <Text style={styles.shopClosedOverlayText}>{UNAVAILABLE_LABEL}</Text>
              </View>
            )}

            <TouchableOpacity style={styles.circleBtn} activeOpacity={0.7} onPress={onClose}>
              <Image source={backIcon} style={styles.backIcon} resizeMode="contain" />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.circleBtn, styles.saveBtn]} activeOpacity={0.7}>
              {/* <Text style={styles.saveMark}>⌕</Text> */}
              <Image source={saveIcon} style={styles.saveIcon} resizeMode="contain" />  
            </TouchableOpacity>
          </View>

          {/* Dots + rating */}
          <View style={styles.underImageRow}>
            <View style={styles.dotsRow}>
              {[0].map(i => (
                <View
                  key={i}
                  style={[styles.dot, styles.dotActive]}
                />
              ))}
            </View>
          </View>

          {/* Info card */}
          <View style={styles.infoCard}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{name}</Text>
              <View style={styles.vegMark}>
                <View style={styles.vegDot} />
              </View>
            </View>

            {/* Price (no size selector for single quantity) */}
            <View style={styles.priceRow}>
              <Text style={styles.price}>₹{price}</Text>
              <Text style={styles.mrp}>MRP {money(mrp)}</Text>
            </View>

            <View style={styles.divider} />

            <Text style={{fontSize: wp('3.8%'), fontWeight: 700}}>Item Description :</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
        </ScrollView>

        {/* Bottom bar */}
        <View
          style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}
          onLayout={e => setBottomBarH(e.nativeEvent.layout.height)}
        >
          <View>
            <Text style={styles.bottomSize}>{quantity.measurement_type || 'Standard'}</Text>
            <View style={styles.bottomPriceRow}>
              <Text style={styles.bottomPrice}>₹{price}</Text>
              <Text style={styles.bottomMrp}>MRP ₹{mrp}</Text>
            </View>
            <Text style={styles.bottomTax}>Inclusive of all taxes</Text>
          </View>

          {qty === 0 ? (
            <TouchableOpacity 
              style={[styles.addBtn, addBlocked && styles.addBtnDisabled]} 
              activeOpacity={addBlocked ? 0.5 : 0.9} 
              onPress={handleAdd}
              disabled={addBlocked}
            >
              <Text style={[styles.addBtnText, addBlocked && styles.addBtnTextDisabled]}>
                {addBlocked ? UNAVAILABLE_LABEL : 'Add to cart'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.qtyStepper, isShopInactive && styles.qtyStepperDisabled]}>
              <TouchableOpacity 
                style={styles.qtyBtn} 
                activeOpacity={0.7} 
                onPress={handleDecrease}
                disabled={isShopInactive}
              >
                <Text style={[styles.qtySign, isShopInactive && styles.qtySignDisabled]}>−</Text>
              </TouchableOpacity>
              <Text style={[styles.qtyValue, isShopInactive && styles.qtyValueDisabled]}>{qty}</Text>
              <TouchableOpacity 
                style={styles.qtyBtn} 
                activeOpacity={0.7} 
                onPress={handleIncrease}
                disabled={addBlocked}
              >
                <Text style={[styles.qtySign, addBlocked && styles.qtySignDisabled]}>＋</Text>
              </TouchableOpacity>
            </View>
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

export default MeatDetails;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('16%'),
  },

  // ---- Image ----
  imageWrap: {
    marginHorizontal: wp('4%'),
    height: hp('32%'),
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1A1A1A',
  },
  image: {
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
  circleBtn: {
    position: 'absolute',
    top: 14,
    left: 14,
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('10%') / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
    backgroundColor: 'rgba(0,0,0,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtn: {
    left: undefined,
    right: 14,
    backgroundColor: '#FFFFFF',
    borderColor: '#E6E6E6',
  },
  backIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: '#FFFFFF',
  },
  saveIcon: {
    width: wp('4.5%'),
    tintColor: '#1A1A1A',
  },
  saveMark: {
    fontSize: 20,
    color: '#1A1A1A',
    fontWeight: '700',
  },

  // ---- Dots + rating ----
  underImageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('7%'),
    marginTop: 14,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  dotActive: {
    backgroundColor: '#8A8A8A',
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  dotInactive: {
    backgroundColor: '#D6D6D6',
  },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 3,
  },
  ratingStars: {
    fontSize: 15,
    color: '#FFC107',
    letterSpacing: 1,
  },
  ratingStarEmpty: {
    color: '#D6D6D6',
  },
  ratingCount: {
    fontSize: 14,
    color: '#333333',
    fontWeight: '600',
    marginLeft: 8,
  },

  // ---- Info card ----
  infoCard: {
    marginHorizontal: wp('4%'),
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: wp('4%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    fontSize: wp('4.5%'),
    fontWeight: '800',
    color: '#1A1A1A',
  },
  vegMark: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#2E8B4A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vegDot: {
    width: wp('2.4%'),
    height: wp('2.4%'),
    borderRadius: wp('2.4%') / 2,
    backgroundColor: '#2E8B4A',
  },

  // ---- Size selector ----
  sizeRow: {
    flexDirection: 'row',
    marginTop: 14,
  },
  sizePill: {
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('0.7%'),
    marginRight: 12,
  },
  sizePillActive: {
    borderColor: TEAL,
    backgroundColor: '#E8F6FA',
  },
  sizePillInactive: {
    borderColor: '#D9DDE2',
    backgroundColor: '#FFFFFF',
  },
  sizePillText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#555555',
  },
  sizePillTextActive: {
    color: '#1A1A1A',
  },

  // ---- Price ----
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 16,
  },
  price: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  mrp: {
    fontSize: 15,
    color: '#9A9A9A',
    textDecorationLine: 'line-through',
    marginLeft: 10,
    fontWeight: '600',
  },
  unitPrice: {
    fontSize: 14,
    color: '#8A8A8A',
    marginTop: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: 16,
  },
  description: {
    fontSize: 15,
    color: '#6A6A6A',
    lineHeight: 24,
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
    paddingHorizontal: wp('5%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 10,
  },
  bottomSize: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '600',
  },
  bottomPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  bottomPrice: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  bottomMrp: {
    fontSize: 13,
    color: '#9A9A9A',
    textDecorationLine: 'line-through',
    marginLeft: 8,
    fontWeight: '600',
  },
  bottomTax: {
    fontSize: 12,
    color: '#8A8A8A',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: hp('1.9%'),
    paddingHorizontal: wp('7%'),
  },
  addBtnDisabled: {
    backgroundColor: '#CCCCCC',
  },
  addBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addBtnTextDisabled: {
    color: '#999999',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: TEAL,
  },
  qtyStepperDisabled: {
    opacity: 0.5,
  },
  qtyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  qtySign: {
    fontSize: 18,
    fontWeight: '700',
    color: TEAL,
  },
  qtySignDisabled: {
    opacity: 0.6,
  },
  qtyValue: {
    fontSize: 16,
    fontWeight: '700',
    color: TEAL,
    marginHorizontal: 12,
  },
  qtyValueDisabled: {
    opacity: 0.6,
  },
});
