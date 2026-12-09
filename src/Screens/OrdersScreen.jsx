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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getOrderList, getOrderDetails } from '../api/orders';
import { resolveBannerImageUrl } from '../api/config';
import DailyEssentailsOrderDetails from './DailyNeedsScreens/DailyEssentailsOrderDetails';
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

// Derive a readable status without relying on exact numeric codes.
const statusLabel = o => {
  if (o.order_deliverd_date_time) return 'Delivered';
  if (Number(o.order_status) === 5 || o.order_cancel_msg) return 'Cancelled';
  if (o.accept_order_date_time) return 'Accepted';
  return 'Placed';
};

const OrderCard = ({ order, onPress }) => {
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
            delivered ? styles.badgeDelivered : cancelled ? styles.badgeCancelled : styles.badgeActive,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              delivered ? styles.badgeTextDelivered : cancelled ? styles.badgeTextCancelled : styles.badgeTextActive,
            ]}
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
    </TouchableOpacity>
  );
};

// focusOrderId: open this order's details as soon as the list loads (used by
// "Track order" right after placing an order). onFocusHandled clears it.
const OrdersScreen = ({ customer, onBack, focusOrderId = null, onFocusHandled }) => {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState(null); // null = loading
  // The order whose details are open (null = the list). Tapping a card sets it.
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const customerId = customer?.customer_id;

  const loadOrders = React.useCallback(async () => {
    if (!customerId) {
      setOrders([]);
      setRefreshing(false);
      return;
    }
    try {
      setOrders(current => current == null ? null : current);
      setOrders(await getOrderList(customerId));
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

  // Jump straight into the just-placed order once the list has it.
  useEffect(() => {
    if (focusOrderId == null || !orders) return;
    const match = orders.find(o => String(o.id) === String(focusOrderId));
    if (match) setSelectedOrder(match);
    onFocusHandled && onFocusHandled();
  }, [focusOrderId, orders, onFocusHandled]);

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
        onBack={() => setSelectedOrder(null)}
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
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {orders.length === 0 ? (
            <View style={styles.center}><Text style={styles.emptyText}>You have no orders yet.</Text></View>
          ) : orders.map(order => (
            <OrderCard key={order.id} order={order} onPress={() => setSelectedOrder(order)} />
          ))}
        </ScrollView>
      )}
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
    paddingBottom: hp('4%'),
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
});
