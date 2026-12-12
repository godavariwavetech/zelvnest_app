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
  Modal,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import DNOrderPlaced from '../DailyNeedsScreens/DNOrderPlaced';
import DeliveryInstructionsCard from '../../components/DeliveryInstructionsCard';
import { placeOrder } from '../../api/orders';
import { getAddresses } from '../../api/address';
import { USER_LAT, USER_LNG, DEFAULT_LOCATION_ID } from '../../api/config';

const backIcon = require('../../assets/icons/back.png');
const heartIcon = require('../../assets/icons/heart.png');
const chevronDown = require('../../assets/icons/chevronDown.png');
const foodFallback = require('../../assets/foodTabImg.png');

// Food = category_id 1 (category_tbl). Stored on the order so OrdersScreen can
// tell food apart from daily-essentials orders.
const FOOD_CATEGORY_ID = 1;
const COUPON_DISCOUNT = 20; // flat discount once items are in the cart
const DELIVERY_CHARGE = 0; // free delivery; GST is included in item prices

const ORANGE = '#EC7A1C';
const ORANGE_DARK = '#C25E12';

const PAYMENT_OPTIONS = [
  { value: 'COD', label: 'Cash on Delivery' },
];

const money = n =>
  `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// One cart line. A food entry is { item, quantity, cartKey, quantity_count }.
const CartItemRow = ({ entry, onInc, onDec }) => {
  const [imgError, setImgError] = useState(false);
  const { item, quantity, quantity_count: qty } = entry;
  const unit = Number(quantity?.selling_price) || 0;
  const uri = item?.item_image;
  const source = uri && !imgError ? { uri } : foodFallback;

  return (
    <View style={styles.itemRow}>
      <Image
        source={source}
        style={styles.itemThumb}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>
          {item?.item_name}
        </Text>
        {!!quantity?.measurement_type && (
          <Text style={styles.itemMeasure}>{quantity.measurement_type}</Text>
        )}
        <Text style={styles.itemPrice}>₹ {unit}</Text>
      </View>

      <View style={styles.itemRight}>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepBtn}
            activeOpacity={0.7}
            onPress={() => onDec(entry.cartKey)}
          >
            <Text style={styles.stepSign}>−</Text>
          </TouchableOpacity>
          <Text style={styles.stepQty}>{qty}</Text>
          <TouchableOpacity
            style={styles.stepBtn}
            activeOpacity={0.7}
            onPress={() => onInc(entry.cartKey)}
          >
            <Text style={styles.stepSign}>+</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.lineTotal}>₹{unit * qty}</Text>
      </View>
    </View>
  );
};

/**
 * Food cart / checkout screen (opened from a restaurant's items via FoodShopItems).
 * Mirrors the daily-needs checkout but with the food (orange) theme, and places a
 * real order (/orderplaced) under category_id 1 so it appears in OrdersScreen next
 * to daily-essentials orders, tagged as a Food order.
 *
 * @param {object[]} props.entries  Food cart entries [{ item, quantity, cartKey, quantity_count }].
 * @param {function} props.onInc    (cartKey) => void
 * @param {function} props.onDec    (cartKey) => void
 * @param {object}   props.shop     The restaurant ({ shop_id, shop_name, shop_image, area }).
 * @param {function} props.onAddMore Close the cart and return to the items list.
 * @param {function} props.onPlaced  Called after a successful order (clears the cart).
 * @param {function} props.onNavigateToOrders Navigate to OrdersScreen.
 * @param {function} props.onNavigateToFood Navigate back to FoodScreen.
 */
const FoodCart = ({
  visible,
  onClose,
  entries = [],
  onInc,
  onDec,
  shop,
  customer,
  location,
  onAddMore,
  onPlaced,
  onNavigateToOrders,
  onNavigateToFood,
}) => {
  const insets = useSafeAreaInsets();
  // Prefer customer_id (from /customerlogin); fall back to id (the key /getprofile
  // and raw customer rows use) so a session enriched from a profile row still
  // resolves an account instead of blocking checkout.
  const customerId = customer?.customer_id ?? customer?.id;

  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [paymentType, setPaymentType] = useState('COD');
  const [payMenuOpen, setPayMenuOpen] = useState(false);
  // Saved delivery addresses; the first is used as the default delivery address.
  const [addresses, setAddresses] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Optional note for the delivery partner, sent as
  // order_lst_t.delivery_instructions and shown back on the order details page.
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  useEffect(() => {
    if (!visible) return undefined;
    if (!customerId) { setRefreshing(false); return undefined; }
    let cancelled = false;
    getAddresses(customerId)
      .then(list => { if (!cancelled) setAddresses(Array.isArray(list) ? list : []); })
      .catch(e => console.log('[FoodCart] getAddresses error:', e.message))
      .finally(() => { if (!cancelled) setRefreshing(false); });
    return () => { cancelled = true; };
  }, [visible, customerId, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  const selectedAddress = addresses[0] || null;

  // Billing — mirrors the daily-needs cart logic.
  const subtotal = entries.reduce(
    (s, e) => s + (Number(e.quantity?.selling_price) || 0) * (e.quantity_count || 1),
    0,
  );
  const grossMrp = entries.reduce(
    (s, e) =>
      s +
      (Number(e.quantity?.actual_price) || Number(e.quantity?.selling_price) || 0) *
        (e.quantity_count || 1),
    0,
  );
  const savings = Math.max(0, grossMrp - subtotal);
  const hasItems = entries.length > 0;
  const couponDiscount = hasItems ? COUPON_DISCOUNT : 0;
  const deliveryCharge = hasItems ? DELIVERY_CHARGE : 0;
  const payable = Math.max(0, subtotal - couponDiscount);
  const grandTotal = payable + deliveryCharge;
  const itemCount = entries.reduce((s, e) => s + (e.quantity_count || 1), 0);

  const handleClose = () => {
    setOrderPlaced(false);
    onClose && onClose();
  };

  const handlePlaceOrder = async () => {
    if (!hasItems || placing) return;
    if (!customerId) {
      Alert.alert('Please log in', 'We could not find your account to place this order.');
      return;
    }

    const shopId = Number(shop?.shop_id) || Number(entries[0]?.item?.shop_id) || 0;
    
    // Check minimum order value
    const minimumOrder = Number(shop?.minimum_order) || 0;
    if (minimumOrder > 0 && subtotal < minimumOrder) {
      const remainingAmount = minimumOrder - subtotal;
      Alert.alert(
        'Minimum order not met',
        `Add ₹${remainingAmount.toFixed(2)} more to place order (Minimum: ₹${minimumOrder})`,
      );
      return;
    }

    const sub_order_array = entries.map(e => {
      const it = e.item;
      const q = e.quantity;
      const unit = Number(q?.selling_price) || 0;
      const unitMrp = Number(q?.actual_price) || unit;
      const cnt = e.quantity_count || 1;
      return {
        item_name: it.item_name || it.name || '',
        item_image: it.item_image || '',
        item_id: it.item_id || q?.id || 0,
        category_id: it.category_id || FOOD_CATEGORY_ID,
        sub_category_id: it.sub_category_id || 0,
        category_name: it.category_name || 'food',
        sub_category_name: it.sub_category_name || '',
        actualitem_price: unitMrp,
        item_price: unit,
        sub_item_count: cnt,
        item_total_amount: unit * cnt,
        filter_name: q?.measurement_type || '',
        item_description: it.item_description || '',
        saving_price: Math.max(0, unitMrp - unit) * cnt,
        shop_id: Number(it.shop_id) || shopId,
        filter_one: it.filter_one || '',
        rack_code: '',
        measurement_type: q?.measurement_type || '',
      };
    });

    const payload = {
      customer_id: customerId,
      customer_name: customer?.customer_name || '',
      customer_mobile_number: customer?.customer_mobile_number || '',
      category_id: FOOD_CATEGORY_ID, // food order
      admin_percentage: Number(entries[0]?.item?.admin_percentage) || 0,
      item_count: itemCount,
      total_amount: subtotal,
      actual_total_amount: grossMrp,
      total_saving_amount: savings,
      coupon_amount: couponDiscount,
      coupon_type: 0,
      coupon_id: 0,
      delivery_charges: deliveryCharge,
      grand_total: grandTotal,
      location_id: location?.id || location?.location_id || DEFAULT_LOCATION_ID,
      location_name: location?.location_name || '',
      payment_type: paymentType,
      payment_id: '',
      order_status: 0,
      order_instructions: '',
      delivery_instructions: deliveryInstructions.trim(),
      delivery_address:
        selectedAddress?.full_address || location?.location_name || 'Not specified',
      order_latitude: String(
        selectedAddress?.customer_latitude || location?.location_latitude || USER_LAT,
      ),
      order_longitude: String(
        selectedAddress?.customer_longitude || location?.location_longitude || USER_LNG,
      ),
      slot_timings: '',
      order_distance: 0,
      ext_del_charge: 0,
      shop_id: shopId,
      order_type: 0, // 0 = instant order
      delivery_charges_gst: 0,
      handling_charges: 0,
      packing_charges: 0,
      packing_charges_gst: 0,
      donation_charges: 0,
      sub_order_array,
    };

    try {
      setPlacing(true);
      await placeOrder(payload);
      // The note belonged to the order that just went out; the next one starts
      // from a blank box.
      setDeliveryInstructions('');
      // Clear cart immediately after successful order
      onPlaced && onPlaced();
      setOrderPlaced(true);
    } catch (err) {
      console.log('[FoodCart] placeOrder error:', err.message);
      Alert.alert('Order failed', 'Something went wrong placing your order. Please try again.');
    } finally {
      setPlacing(false);
    }
  };

  if (orderPlaced) {
    return (
      <Modal visible={visible} animationType="slide" onRequestClose={handleClose} statusBarTranslucent>
        <DNOrderPlaced
          categoryId={FOOD_CATEGORY_ID}
          onTrackOrder={() => {
            handleClose();
            onNavigateToOrders && onNavigateToOrders();
          }}
          onContinueShopping={() => {
            handleClose();
            onNavigateToFood && onNavigateToFood();
          }}
        />
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity activeOpacity={0.7} onPress={handleClose}>
            <Image source={backIcon} style={styles.headerIcon} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {shop?.shop_name || 'Cart'}
          </Text>
          <TouchableOpacity style={styles.headerHeart} activeOpacity={0.7}>
            <Image source={heartIcon} style={styles.headerHeartIcon} resizeMode="contain" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Cart Items */}
          <Text style={styles.sectionLabel}>Cart Items</Text>
          <View style={styles.card}>
            {hasItems ? (
              entries.map((entry, idx) => (
                <View key={entry.cartKey}>
                  <CartItemRow entry={entry} onInc={onInc} onDec={onDec} />
                  {idx < entries.length - 1 && <View style={styles.rowDivider} />}
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>Your cart is empty</Text>
            )}
          </View>

          <TouchableOpacity activeOpacity={0.7} onPress={onAddMore}>
            <Text style={styles.addMore}>+ Add more Items</Text>
          </TouchableOpacity>

          {/* Delivery address (uses the customer's saved address) */}
          {hasItems && (
            <View style={styles.addressCard}>
              <Text style={styles.addressLabel}>Deliver to</Text>
              <Text style={styles.addressText} numberOfLines={2}>
                {selectedAddress?.full_address ||
                  location?.location_name ||
                  'Add a delivery address in your profile'}
              </Text>
            </View>
          )}

          {/* Delivery instructions — optional note for the delivery partner,
              stored on the order as delivery_instructions. */}
          {hasItems && (
            <DeliveryInstructionsCard
              value={deliveryInstructions}
              onChange={setDeliveryInstructions}
              color={ORANGE}
              style={styles.instructionsCard}
            />
          )}

          {/* Billing */}
          {hasItems && (
            <>
              <Text style={styles.sectionLabel}>Billing</Text>
              <View style={styles.card}>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Total</Text>
                  <Text style={styles.billValue}>{money(subtotal)}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Savings</Text>
                  <Text style={styles.billSaving}>₹{savings.toFixed(2)}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Coupon Discount</Text>
                  <Text style={styles.billSaving}>₹{couponDiscount.toFixed(2)}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Delivery Charge</Text>
                  <Text style={styles.billValue}>₹{deliveryCharge.toFixed(2)}</Text>
                </View>
                <View style={styles.billDivider} />
                <View style={styles.billRow}>
                  <Text style={styles.billTotalLabel}>TOTAL</Text>
                  <Text style={styles.billTotalValue}>{money(grandTotal)}</Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom bar: payment type + Place Order */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
          <View style={styles.payByWrap}>
            {payMenuOpen && (
              <View style={styles.payMenu}>
                {PAYMENT_OPTIONS.map(opt => {
                  const selected = paymentType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={styles.payMenuItem}
                      activeOpacity={0.7}
                      onPress={() => {
                        setPaymentType(opt.value);
                        setPayMenuOpen(false);
                      }}
                    >
                      <Text style={[styles.payMenuText, selected && styles.payMenuTextActive]}>
                        {opt.label}
                      </Text>
                      {selected && <Text style={styles.payMenuTick}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <TouchableOpacity style={styles.payBy} activeOpacity={0.7} onPress={() => setPayMenuOpen(o => !o)}>
              <Text style={styles.payByLabel}>PAYMENT TYPE</Text>
              <View style={styles.payByValueRow}>
                <Text style={styles.payByValue}>{paymentType}</Text>
                <Image
                  source={chevronDown}
                  style={[styles.payByChevron, payMenuOpen && styles.payByChevronOpen]}
                  resizeMode="contain"
                />
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.placeOrderBtn, (!hasItems || placing) && styles.placeOrderBtnDisabled]}
            activeOpacity={0.9}
            disabled={!hasItems || placing}
            onPress={handlePlaceOrder}
          >
            <Text style={styles.placeOrderTotal}>{money(grandTotal)}</Text>
            <Text style={styles.placeOrderText}>{placing ? 'Placing…' : 'Place Order  ›'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default FoodCart;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: 14,
    backgroundColor: ORANGE,
  },
  headerIcon: { width: wp('5%'), height: wp('5%'), tintColor: '#FFFFFF' },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 14,
  },
  headerHeart: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerHeartIcon: { width: wp('4.5%'), height: wp('4.5%'), tintColor: '#FFFFFF' },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: wp('4%'), paddingBottom: hp('4%') },

  sectionLabel: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: hp('1%'),
    marginTop: hp('0.5%'),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('3.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 1,
  },
  emptyText: {
    textAlign: 'center',
    color: '#999999',
    fontSize: wp('3.6%'),
    paddingVertical: hp('2%'),
  },

  // Cart row
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: hp('1%') },
  itemThumb: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: 10,
    backgroundColor: '#FFF3E0',
  },
  itemInfo: { flex: 1, marginLeft: wp('3%') },
  itemName: { fontSize: wp('3.8%'), fontWeight: '600', color: '#1A1A1A' },
  itemMeasure: { fontSize: wp('3%'), color: '#8A8A8A', marginTop: 2 },
  itemPrice: { fontSize: wp('3.6%'), fontWeight: '700', color: ORANGE_DARK, marginTop: 3 },
  itemRight: { alignItems: 'flex-end', marginLeft: wp('2%') },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ORANGE,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepBtn: { paddingHorizontal: 9, paddingVertical: 3, backgroundColor: '#FFF4EA' },
  stepSign: { fontSize: wp('4.2%'), fontWeight: '700', color: ORANGE_DARK },
  stepQty: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: wp('3.6%'),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  lineTotal: { fontSize: wp('3.6%'), fontWeight: '700', color: '#1A1A1A', marginTop: 6 },
  rowDivider: { height: 1, backgroundColor: '#F0F0F0', marginLeft: wp('17%') },

  addMore: {
    fontSize: wp('3.8%'),
    fontWeight: '700',
    color: ORANGE_DARK,
    marginTop: hp('1.4%'),
    marginBottom: hp('1%'),
  },

  // Address
  addressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('3.5%'),
    marginBottom: hp('1.5%'),
    borderLeftWidth: 3,
    borderLeftColor: ORANGE,
  },
  addressLabel: { fontSize: wp('3%'), fontWeight: '600', color: '#9A9A9A' },
  addressText: { fontSize: wp('3.6%'), fontWeight: '600', color: '#1A1A1A', marginTop: 3 },

  // The shared instructions card ships with the daily-needs radius/shadow; the
  // food cart uses flatter cards, so soften it to match the rest of this screen.
  instructionsCard: {
    borderRadius: 14,
    shadowOpacity: 0,
    elevation: 0,
  },

  // Billing
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp('0.7%'),
  },
  billLabel: { fontSize: wp('3.6%'), color: '#6A6A6A' },
  billValue: { fontSize: wp('3.6%'), fontWeight: '600', color: '#1A1A1A' },
  billSaving: { fontSize: wp('3.6%'), fontWeight: '600', color: '#2E8B4A' },
  billDivider: { height: 1, backgroundColor: '#EDEDED', marginVertical: hp('0.8%'), borderStyle: 'dashed' },
  billTotalLabel: { fontSize: wp('4%'), fontWeight: '800', color: '#1A1A1A' },
  billTotalValue: { fontSize: wp('4.2%'), fontWeight: '800', color: ORANGE_DARK },

  // Bottom bar
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('4%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  payByWrap: { position: 'relative', marginRight: wp('3%') },
  payBy: { paddingVertical: 4 },
  payByLabel: { fontSize: wp('2.8%'), color: '#9A9A9A', fontWeight: '600' },
  payByValueRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  payByValue: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A', marginRight: 4 },
  payByChevron: { width: wp('3%'), height: wp('3%'), tintColor: '#1A1A1A' },
  payByChevronOpen: { transform: [{ rotate: '180deg' }] },
  payMenu: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 4,
    minWidth: wp('45%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  payMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('1.2%'),
    paddingHorizontal: wp('4%'),
  },
  payMenuText: { fontSize: wp('3.6%'), color: '#4A4A4A' },
  payMenuTextActive: { color: ORANGE_DARK, fontWeight: '700' },
  payMenuTick: { color: ORANGE_DARK, fontWeight: '800' },

  placeOrderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ORANGE,
    borderRadius: 12,
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('5%'),
  },
  placeOrderBtnDisabled: { opacity: 0.6 },
  placeOrderTotal: { color: '#FFFFFF', fontSize: wp('4%'), fontWeight: '800' },
  placeOrderText: { color: '#FFFFFF', fontSize: wp('4%'), fontWeight: '700' },
});
