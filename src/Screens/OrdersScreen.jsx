import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getOrderList, getOrderDetails, cancelOrder } from '../api/orders';
import { resolveBannerImageUrl } from '../api/config';
import DailyEssentailsOrderDetails from './DailyNeedsScreens/DailyEssentailsOrderDetails';
import CancelOrderModal from '../components/CancelOrderModal';
import { useBottomTabBarHeight } from '../components/BottomTabBar';
import { statusLabel, isCancellable } from '../utils/orderStatus';
import useHardwareBack from '../hooks/useHardwareBack';

const shopFallback = require('../assets/multiShop.png');
const backIcon = require('../assets/icons/back.png');

const TEAL = '#0E7C9D';
const GREEN = '#22C55E';

// Order category (from the joined shop's category_id) so food and daily-essentials
// orders are easy to tell apart in the list. 1 = food, 2 = daily essentials.
const CATEGORY_META = {
  1: { label: 'Food', color: '#C25E12', bg: '#FBE4CE' },
  2: { label: 'Daily Essentials', color: '#0E7C9D', bg: '#DCF0F6' },
};
const categoryMeta = o =>
  CATEGORY_META[Number(o.category_id)] || { label: 'Order', color: '#6A6A6A', bg: '#ECECEC' };

const OrderCard = ({ order, onPress, onCancel }) => {
  const [imgError, setImgError] = useState(false);
  const [isMultiShop, setIsMultiShop] = useState(false);
  const [hasMultipleCategories, setHasMultipleCategories] = useState(false);

  // Fetch order details on mount to determine if multi-shop and mixed categories
  useEffect(() => {
    if (!order?.id) return;
    
    getOrderDetails(order.id)
      .then(items => {
        if (items && items.length > 0) {
          // Check if items from multiple shops
          const uniqueShops = new Set(items.map(item => item.shop_id)).size;
          setIsMultiShop(uniqueShops > 1);
          
          // Check if has both Food and Daily Essentials items
          const hasFood = items.some(item => item.category === 'Food');
          const hasDailyEssentials = items.some(item => item.category !== 'Food');
          setHasMultipleCategories(hasFood && hasDailyEssentials);
        }
      })
      .catch(e => {
        console.log('[OrderCard] getOrderDetails error:', e.message);
      });
  }, [order?.id]);

  const uri = !isMultiShop && resolveBannerImageUrl(order.shop_image);
  const source = uri && !imgError ? { uri } : shopFallback;
const status = statusLabel(order);
const cancelled = status === 'Cancelled';
const rejected = status === 'Rejected';
const delivered = status === 'Delivered';
  const cat = categoryMeta(order);
  const displayName = isMultiShop ? 'Multi-Shop Order' : (order.shop_name || 'Order');

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.cardTop}>
        <Image
          source={source}
          style={styles.shopImage}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
        <View style={styles.cardInfo}>
          <Text style={styles.shopName} numberOfLines={1}>
            {displayName}
          </Text>
          {hasMultipleCategories && (
            <View style={[styles.categoryChip, { backgroundColor: cat.bg }]}>
              <Text style={[styles.categoryChipText, { color: cat.color }]}>Daily Essentials, Food</Text>
            </View>
          )}
          <Text style={styles.orderId} numberOfLines={1}>
            #{order.order_id}
          </Text>
          <Text style={styles.orderDate}>{order.order_date}</Text>
        </View>
        <View
          style={[
            styles.badge,
delivered
  ? styles.badgeDelivered
  : cancelled || rejected
    ? styles.badgeCancelled
    : styles.badgeActive,          ]}
        >
          <Text
            style={[
              styles.badgeText,
delivered
  ? styles.badgeTextDelivered
  : cancelled || rejected
    ? styles.badgeTextCancelled
    : styles.badgeTextActive,            ]}
          >
            {status}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.cardBottom}>
        <Text style={styles.metaText}>
          {order.item_count} {Number(order.item_count) === 1 ? 'item' : 'items'} · {order.payment_type || 'COD'}
        </Text>
        <Text style={styles.total}>₹{order.grand_total}</Text>
      </View>

      {/* Cancel straight from the list while the store has not accepted the
          order yet — the same window the details screen offers. */}
      {isCancellable(order) && (
        <TouchableOpacity
          style={styles.cancelBtn}
          activeOpacity={0.8}
          onPress={onCancel}
        >
          <Text style={styles.cancelBtnText}>Cancel Order</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

// focusOrderId: open this order's details as soon as the list loads (used by
// "Track order" right after placing an order). onFocusHandled clears it.
const OrdersScreen = ({ customer, onBack, focusOrderId = null, onFocusHandled }) => {
  const insets = useSafeAreaInsets();
  // The BottomTabBar floats over this screen, so the list must end above it or
  // the last card's Cancel Order button is unreachable.
  const tabBarHeight = useBottomTabBarHeight();
  const [orders, setOrders] = useState(null); // null = loading
  // The order whose details are open (null = the list). Tapping a card sets it.
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  // The order the cancel sheet is confirming (null = sheet closed).
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const customerId = customer?.customer_id ?? customer?.id;

  const loadOrders = React.useCallback(async () => {
    if (!customerId) {
      setOrders([]);
      setRefreshing(false);
      return;
    }
    try {
      setOrders(current => current == null ? null : current);
      const list = await getOrderList(customerId);
      console.log('[OrdersScreen] orders (full)', JSON.stringify(list, null, 2));
      setOrders(list);
    } catch (e) {
      console.log('[OrdersScreen] getOrderList error:', e.message);
      setOrders(current => current || []);
    } finally {
      setRefreshing(false);
    }
  }, [customerId]);

  useEffect(() => { loadOrders(); }, [loadOrders]);
  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    loadOrders();
  };

  // Cancel from the list. The backend only lets this through while the order is
  // still at "placed" (order_status 0); once the store accepts it, it answers
  // "already accepted" instead, and reloading the list surfaces the new status.
  const handleCancel = async reason => {
    const target = cancelTarget;
    if (!target?.id || cancelling) return;
    try {
      setCancelling(true);
      const res = await cancelOrder({ orderId: target.id, customerId, reason });
      setCancelTarget(null);
      if (res.cancelled) {
        Alert.alert('Order cancelled', `Order #${target.order_id} has been cancelled.`);
      } else {
        Alert.alert(
          'Too late to cancel',
          'The store has already accepted this order, so it can no longer be cancelled. Please contact support if you still need help.',
        );
      }
      loadOrders();
    } catch (e) {
      console.log('[OrdersScreen] cancelOrder error:', e.message);
      Alert.alert('Could not cancel', 'Something went wrong cancelling your order. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const focusRetryRef = React.useRef(null);
  // Jump straight into the just-placed order once the list has it.
  useEffect(() => {
    if (focusOrderId == null || !orders) return;
    const match = orders.find(o => String(o.id) === String(focusOrderId));
    if (!match && focusRetryRef.current !== String(focusOrderId)) {
      // The list on screen predates this order (e.g. a notification arrived for a
      // newer order): reload once and look again instead of dropping the tap.
      focusRetryRef.current = String(focusOrderId);
      loadOrders();
      return;
    }
    focusRetryRef.current = null;
    if (match) setSelectedOrder(match);
    onFocusHandled && onFocusHandled();
  }, [focusOrderId, orders, onFocusHandled, loadOrders]);

  // Android back on the order details page returns to the order list.
  useHardwareBack(() => {
    setSelectedOrder(null);
    return true;
  }, !!selectedOrder);

  // Tapping a card opens its details; the details screen's back returns here.
  if (selectedOrder) {
    return (
      <DailyEssentailsOrderDetails
        order={selectedOrder}
        customer={customer}
        onBack={() => setSelectedOrder(null)}
        // Pull the fresh row so the list behind shows the new status.
        onCancelled={loadOrders}
      />
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="#8fccdb" barStyle="dark-content" />

      {/* Header: colored gradient + back icon, matching the shop screens. */}
      <LinearGradient
        colors={['#bdeefa', '#26afd1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { paddingTop: insets.top + 8 }]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.7} onPress={onBack}>
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            My Orders
          </Text>
        </View>
      </LinearGradient>

      {orders == null ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={TEAL} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + hp('2%') }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {orders.length === 0 ? (
            <View style={styles.center}><Text style={styles.emptyText}>You have no orders yet.</Text></View>
          ) : orders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              onPress={() => setSelectedOrder(order)}
              onCancel={() => setCancelTarget(order)}
            />
          ))}
        </ScrollView>
      )}

      <CancelOrderModal
        visible={!!cancelTarget}
        order={cancelTarget}
        busy={cancelling}
        onConfirm={handleCancel}
        onClose={() => {
          if (!cancelling) setCancelTarget(null);
        }}
      />
    </View>
  );
};

export default OrdersScreen;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
  topGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('3%'),
    paddingTop: hp('2%')
  },
  backArrow: {
    height: wp('5%'),
    width: wp('8%'),
    tintColor: TEAL,
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: TEAL,
    marginLeft: 14,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: wp('3.8%'), color: '#9AA0A6' },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('1.8%'),
    // paddingBottom is applied inline from useBottomTabBarHeight().
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('3.5%'),
    marginBottom: hp('1.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shopImage: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: 10,
    backgroundColor: '#EDF4F7',
    marginRight: wp('3%'),
  },
  cardInfo: { flex: 1 },
  shopName: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  categoryChip: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: wp('2%'),
    paddingVertical: 1,
    marginTop: 3,
  },
  categoryChipText: {
    fontSize: wp('2.8%'),
    fontWeight: '700',
  },
  orderId: {
    fontSize: wp('3.2%'),
    color: '#6B7378',
    marginTop: 1,
  },
  orderDate: {
    fontSize: wp('3.1%'),
    color: '#9AA0A6',
    marginTop: 2,
  },
  badge: {
    borderRadius: 20,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    marginLeft: 8,
  },
  badgeActive: { backgroundColor: '#E8F4F8' },
  badgeDelivered: { backgroundColor: '#E7F9EE' },
  badgeCancelled: { backgroundColor: '#FDEBEB' },
  badgeText: { fontSize: wp('3%'), fontWeight: '700' },
  badgeTextActive: { color: TEAL },
  badgeTextDelivered: { color: GREEN },
  badgeTextCancelled: { color: '#E0583B' },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: hp('1.4%'),
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaText: {
    fontSize: wp('3.4%'),
    color: '#6B7378',
  },
  total: {
    fontSize: wp('4.2%'),
    fontWeight: '800',
    color: '#1A1A1A',
  },

  // Cancel action on a still-cancellable card.
  cancelBtn: {
    marginTop: hp('1.4%'),
    height: hp('4.6%'),
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F0C4BA',
    backgroundColor: '#FFF5F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: wp('3.5%'),
    fontWeight: '700',
    color: '#E0583B',
  },
});
