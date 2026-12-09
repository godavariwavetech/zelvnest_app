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

import { getOrderDetails } from '../../api/orders';
import { resolveBannerImageUrl } from '../../api/config';
import { getCategoryName } from '../../context/CategoryContext';

const backIcon = require('../../assets/icons/back.png');
const shopFallback = require('../../assets/waterStore3.png');
const itemFallback = require('../../assets/categoryImages/groceries.png');

const TEAL = '#0E7C9D';
const GREEN = '#22C55E';



// Helper function to get main category for an item
const getMainCategoryForItem = (item) => {
  // First try getCategoryName from context (uses sub_category_id mapping)
  const contextCategory = getCategoryName(item);
  if (contextCategory && contextCategory !== '') {
    return contextCategory;
  }
  
  // Fallback: check various category-related fields from the order item
  let categoryField = item.sub_category_name || item.category_name || item.category || '';
  
  // Normalize for case-insensitive matching
  const normalizedCategory = String(categoryField).trim().toLowerCase();
  
  // Look for main category keywords in the normalized name
  if (normalizedCategory.includes('grocery') || normalizedCategory.includes('rice') || 
      normalizedCategory.includes('oil') || normalizedCategory.includes('flour') ||
      normalizedCategory.includes('dal') || normalizedCategory.includes('spice') ||
      normalizedCategory.includes('sugar') || normalizedCategory.includes('salt') ||
      normalizedCategory.includes('tea') || normalizedCategory.includes('coffee') ||
      normalizedCategory.includes('grain') || normalizedCategory.includes('pulse') ||
      normalizedCategory.includes('cereal') || normalizedCategory.includes('atta')) {
    return 'Grocery';
  }
  
  if (normalizedCategory.includes('meat') || normalizedCategory.includes('chicken') ||
      normalizedCategory.includes('mutton') || normalizedCategory.includes('fish') ||
      normalizedCategory.includes('beef') || normalizedCategory.includes('seafood')) {
    return 'Meat';
  }
  
  if (normalizedCategory.includes('vegetable') || normalizedCategory.includes('tomato') ||
      normalizedCategory.includes('onion') || normalizedCategory.includes('potato') ||
      normalizedCategory.includes('cabbage') || normalizedCategory.includes('carrot') ||
      normalizedCategory.includes('broccoli') || normalizedCategory.includes('spinach') ||
      normalizedCategory.includes('lettuce') || normalizedCategory.includes('cucumber') ||
      normalizedCategory.includes('bean') || normalizedCategory.includes('pea')) {
    return 'Vegetables';
  }
  
  if (normalizedCategory.includes('snack') || normalizedCategory.includes('chip') ||
      normalizedCategory.includes('biscuit') || normalizedCategory.includes('cookie') ||
      normalizedCategory.includes('nut') || normalizedCategory.includes('dry fruit')) {
    return 'Snacks';
  }
  
  if (normalizedCategory.includes('water')) {
    return 'Water';
  }
  
  if (normalizedCategory.includes('food')) {
    return 'Food';
  }
  
  // Last resort: return the original category name or Others
  return categoryField || 'Others';
};

// Mirror OrdersScreen's status logic so the badge matches the list.
const statusLabel = o => {
  if (o.order_deliverd_date_time) return 'Delivered';
  if (Number(o.order_status) === 5 || o.order_cancel_msg) return 'Cancelled';
  if (o.accept_order_date_time) return 'Accepted';
  return 'Placed';
};

const money = n =>
  `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// A single line item from sub_orders_items_t.
const ItemRow = ({ item }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.item_image && !imgError ? { uri: item.item_image } : itemFallback;
  const qty = Number(item.sub_item_count) || 1;
  const unit = Number(item.item_price) || 0;
  const unitMrp = Number(item.actualitem_price) || unit;
  const lineTotal = Number(item.item_total_amount) || unit * qty;

  return (
    <View style={styles.itemRow}>
      <Image
        source={source}
        style={styles.itemImage}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>
          {item.item_name}
        </Text>
        {!!item.measurement_type && (
          <Text style={styles.itemMeasure}>{item.measurement_type}</Text>
        )}
        <View style={styles.itemPriceRow}>
          <Text style={styles.itemUnit}>{money(unit)}</Text>
          {unitMrp > unit && <Text style={styles.itemMrp}>{money(unitMrp)}</Text>}
          <Text style={styles.itemQty}>× {qty}</Text>
        </View>
      </View>
      <Text style={styles.itemTotal}>{money(lineTotal)}</Text>
    </View>
  );
};

const Row = ({ label, value, strong, green }) => (
  <View style={styles.billRow}>
    <Text style={[styles.billLabel, strong && styles.billLabelStrong]}>{label}</Text>
    <Text
      style={[
        styles.billValue,
        strong && styles.billValueStrong,
        green && styles.billValueGreen,
      ]}
    >
      {value}
    </Text>
  </View>
);

const DailyEssentailsOrderDetails = ({ order, onBack }) => {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(null); // null = loading
  const [shopImgError, setShopImgError] = useState(false);
  const [collapsed, setCollapsed] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const orderId = order?.id;

  useEffect(() => {
    let cancelled = false;
    if (!orderId) {
      setItems([]);
      setRefreshing(false);
      return undefined;
    }
    if (refreshKey === 0) setItems(null);
    getOrderDetails(orderId)
      .then(list => {
        if (!cancelled) setItems(list);
      })
      .catch(e => {
        console.log('[OrderDetails] getOrderDetails error:', e.message);
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, refreshKey]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  const status = statusLabel(order || {});
  const cancelled = status === 'Cancelled';
  const delivered = status === 'Delivered';

  const shopUri = resolveBannerImageUrl(order?.shop_image);
  const shopSource = shopUri && !shopImgError ? { uri: shopUri } : shopFallback;

  // Group items by category
  const groupedItems = items && items.length > 0
    ? items.reduce((groups, item) => {
        // Use helper function to get main category (Grocery, Meat, Vegetables, etc.)
        const category = getMainCategoryForItem(item);
        
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(item);
        return groups;
      }, {})
    : {};

  // Order of categories (show in this order)
  const categoryOrder = ['Grocery', 'Meat', 'Vegetables', 'Snacks', 'Food', 'Water'];
  const orderedCategories = [
    ...categoryOrder.filter(cat => groupedItems[cat]),
    ...Object.keys(groupedItems).filter(cat => !categoryOrder.includes(cat)), // Add any other categories at the end
  ];

  const toggleCollapsed = (category) => {
    setCollapsed(prev => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  // Detect if order has items from multiple shops
  const uniqueShops = items && items.length > 0
    ? new Set(items.map(item => item.shop_id)).size
    : 0;
  const isMultiShopOrder = uniqueShops > 1;

  // Bill breakdown — values come straight from the order_lst_t row.
  const itemTotal = Number(order?.total_amount) || 0;
  const savings = Number(order?.total_saving_amount) || 0;
  const coupon = Number(order?.coupon_amount) || 0;
  const delivery = Number(order?.delivery_charges) || 0;
  const handling = Number(order?.handling_charges) || 0;
  const grand = Number(order?.grand_total) || 0;
  // packing_charges isn't always returned as its own column, but the stored
  // grand_total already includes it. If the field is missing, recover packing as
  // the leftover after the known lines so it still shows and the total matches.
  const packingField = Number(order?.packing_charges) || 0;
  const packing =
    packingField > 0
      ? packingField
      : Math.max(0, grand - (Math.max(0, itemTotal - coupon) + delivery + handling));

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="#8fccdb" barStyle="dark-content" />

      {/* Header */}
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
            Order Details
          </Text>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Shop + order summary (hidden for multi-shop orders) */}
        {!isMultiShopOrder && (
          <View style={styles.card}>
            <View style={styles.shopRow}>
              <Image
                source={shopSource}
                style={styles.shopImage}
                resizeMode="cover"
                onError={() => setShopImgError(true)}
              />
              <View style={styles.shopInfo}>
                <Text style={styles.shopName}>
                  {order?.shop_name || 'Order'}
                </Text>
                <Text style={styles.orderMeta} numberOfLines={1}>
                  #{order?.order_id}
                </Text>
                <Text style={styles.orderMeta}>{order?.order_date}</Text>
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
          </View>
        )}

        {/* Items */}
        <Text style={styles.sectionTitle}>Items</Text>
        <View style={styles.card}>
          {items == null ? (
            <View style={styles.itemsLoading}>
              <ActivityIndicator size="small" color={TEAL} />
            </View>
          ) : items.length === 0 ? (
            <Text style={styles.emptyItems}>No items found for this order.</Text>
          ) : (
            orderedCategories.map((category, catIdx) => {
              const categoryItems = groupedItems[category] || [];
              const isCollapsed = !!collapsed[category];
              
              return (
                <View key={category}>
                  {catIdx > 0 && <View style={styles.categoryDivider} />}
                  
                  {/* Category Header */}
                  <TouchableOpacity 
                    style={styles.categoryHeader}
                    activeOpacity={0.7}
                    onPress={() => toggleCollapsed(category)}
                  >
                    <Text style={styles.categoryTitle}>{category}</Text>
                    <Text style={styles.categoryCount}>
                      {categoryItems.length} {categoryItems.length === 1 ? 'item' : 'items'}
                    </Text>
                    <Text style={[styles.chevron, isCollapsed && styles.chevronDown]}>
                      ▼
                    </Text>
                  </TouchableOpacity>

                  {/* Items in category */}
                  {!isCollapsed && (
                    <>
                      {categoryItems.map((it, idx) => (
                        <View key={it.id ?? idx}>
                          {idx > 0 && <View style={styles.itemDivider} />}
                          <ItemRow item={it} />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* Delivery address */}
        {!!order?.delivery_address && (
          <>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <View style={styles.card}>
              <Text style={styles.addressText}>{order.delivery_address}</Text>
            </View>
          </>
        )}

        {/* Bill details */}
        <Text style={styles.sectionTitle}>Bill Details</Text>
        <View style={styles.card}>
          <Row label="Item Total" value={money(itemTotal)} />
          {savings > 0 && <Row label="Savings" value={`- ${money(savings)}`} green />}
          {coupon > 0 && <Row label="Coupon" value={`- ${money(coupon)}`} green />}
          {handling > 0 && <Row label="Handling Charges" value={money(handling)} />}
          <Row label="Delivery Charge" value={delivery > 0 ? money(delivery) : 'FREE'} green={delivery === 0} />
          {packing > 0 && <Row label="Packing Charges" value={money(packing)} />}
          <View style={styles.billDivider} />
          <Row label="Grand Total" value={money(grand)} strong />
        </View>

        {/* Payment */}
        <View style={[styles.card, styles.payCard]}>
          <Text style={styles.payLabel}>Payment Method</Text>
          <Text style={styles.payValue}>{order?.payment_type || 'COD'}</Text>
        </View>
      </ScrollView>
    </View>
  );
};

export default DailyEssentailsOrderDetails;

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
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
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

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('1.8%'),
  },

  sectionTitle: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: hp('1.8%'),
    marginBottom: hp('1%'),
    marginLeft: 2,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('3.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  // ---- Shop summary ----
  shopRow: { flexDirection: 'row', alignItems: 'center' },
  shopImage: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: 10,
    backgroundColor: '#EDF4F7',
    marginRight: wp('3%'),
  },
  shopInfo: { flex: 1 },
  shopName: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A' },
  orderMeta: { fontSize: wp('3.1%'), color: '#9AA0A6', marginTop: 2 },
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

  // ---- Items ----
  itemsLoading: { paddingVertical: hp('2%'), alignItems: 'center' },
  emptyItems: { fontSize: wp('3.6%'), color: '#9AA0A6', paddingVertical: hp('1%') },
  categoryDivider: { height: 1, backgroundColor: '#F2F2F2', marginVertical: hp('1.2%') },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.2%'),
    paddingHorizontal: wp('1%'),
  },
  categoryTitle: {
    fontSize: wp('3.8%'),
    fontWeight: '700',
    color: TEAL,
    flex: 1,
  },
  categoryCount: {
    fontSize: wp('3.2%'),
    color: '#9AA0A6',
    marginRight: wp('2%'),
  },
  chevron: {
    fontSize: wp('3.5%'),
    color: TEAL,
    transform: [{ rotate: '180deg' }],
  },
  chevronDown: {
    transform: [{ rotate: '0deg' }],
  },
  itemDivider: { height: 1, backgroundColor: '#F2F2F2', marginVertical: hp('1.2%') },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  itemImage: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: 10,
    backgroundColor: '#F4F7F8',
    marginRight: wp('3%'),
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: wp('3.7%'), fontWeight: '600', color: '#1A1A1A' },
  itemMeasure: { fontSize: wp('3.1%'), color: '#8A9298', marginTop: 2 },
  itemPriceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  itemUnit: { fontSize: wp('3.4%'), fontWeight: '700', color: '#1A1A1A' },
  itemMrp: {
    fontSize: wp('3%'),
    color: '#AEB4B8',
    textDecorationLine: 'line-through',
    marginLeft: 6,
  },
  itemQty: { fontSize: wp('3.2%'), color: '#6B7378', marginLeft: 8 },
  itemTotal: { fontSize: wp('3.8%'), fontWeight: '800', color: '#1A1A1A', marginLeft: 8 },

  // ---- Address ----
  addressText: { fontSize: wp('3.6%'), color: '#49535A', lineHeight: wp('5.4%') },

  // ---- Bill ----
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp('0.6%'),
  },
  billLabel: { fontSize: wp('3.6%'), color: '#6B7378' },
  billLabelStrong: { fontSize: wp('4%'), fontWeight: '800', color: '#1A1A1A' },
  billValue: { fontSize: wp('3.6%'), color: '#1A1A1A', fontWeight: '600' },
  billValueStrong: { fontSize: wp('4.4%'), fontWeight: '800', color: '#1A1A1A' },
  billValueGreen: { color: GREEN },
  billDivider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: hp('1%') },

  // ---- Payment ----
  payCard: {
    marginTop: hp('1.8%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('18%')
  },
  payLabel: { fontSize: wp('3.8%'), color: '#6B7378', fontWeight: '600' },
  payValue: { fontSize: wp('4%'), color: TEAL, fontWeight: '800' },
});
